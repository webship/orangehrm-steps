#!/usr/bin/env bash
# Builds the site the suite runs against: the open-source HR system at a pinned
# release, from its release archive on GitHub, installed with its own
# command-line installer in a DDEV project of type php (Apache, PHP-FPM) on the
# project's MariaDB. Then the test data of this pack
# (site/tools/webship-test-setup.php, through the application's own REST API as
# the administrator): the accounts below and their employees, a leave period, a
# leave type with entitlements, the timesheet period, a job title, a vacancy
# and made-up employees for the lists. Mail stays in the project.
#
# Settings (environment variables, all optional):
#   PROJECT_NAME       the DDEV project name                      (default orangehrmsteps)
#   SITE_DIR           the project folder                         (default a new temporary folder)
#   PHP_VERSION        the PHP of the web container               (default 8.3)
#   APP_VERSION        the release of the application             (default 5.9.1)
#   APP_ZIP            a release archive already on disk          (default: downloaded)
#   ACCOUNT_PASSWORD   the password of the accounts below         (default the workspace's shared test password)
#   ACCOUNTS_ONLY      1: build nothing, make the accounts of the site in SITE_DIR again
#   CANCEL_ONLY        1: build nothing, remove the accounts below (their employees stay)
#   COUNTS_ONLY        1: build nothing, print what the site holds, to compare runs
#   TIDY_ONLY          1: build nothing, remove what a stopped run left behind ("Webship test ...")
#   SETUP_ONLY         1: build nothing, make the test data of the site in SITE_DIR (each part only when it is missing)
#   MEMORY_LIMIT       the memory cap of each container           (default 1g; "" for none)
#   START_LOCK         a lock file: `ddev start` runs under `flock -x` on it (machines with several builds at once)
#
# The accounts are configuration: this script creates them and cucumber.js names
# them; the features never create or delete accounts.
#   administrator  the Admin role (the installer's first account), employee Ada Lovegood
#   supervisor     the ESS role, employee Sam Supervisor, the supervisor of Emma Employee
#   employee       the ESS role, employee Emma Employee, 12 days of the leave type "Webship Annual"
#
# Only the open-source release is installed: no paid add-on, no registration
# with the vendor (the installer's consent is off), no sign-in to any service.
set -euo pipefail

PROJECT_NAME="${PROJECT_NAME:-orangehrmsteps}"
PHP_VERSION="${PHP_VERSION:-8.3}"
APP_VERSION="${APP_VERSION:-5.9.1}"
MEMORY_LIMIT="${MEMORY_LIMIT-1g}"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SITE_DIR="${SITE_DIR:-$(mktemp -d)}"
DEFAULT_PASSWORD='dD.123123ddd'

# The password goes to the container in a file only its owner reads, never on a
# command line; the file is removed right after.
setup_tool() {
  cp "$REPO_DIR/site/tools/webship-test-setup.php" webship-test-setup.php
  (umask 077; printf '%s\n' "${ACCOUNT_PASSWORD:-$DEFAULT_PASSWORD}" > .webship-test-password)
  local status=0
  ddev exec "WEBSHIP_TEST_PASSWORD_FILE=.webship-test-password php webship-test-setup.php $1" < /dev/null || status=$?
  rm -f .webship-test-password webship-test-setup.php
  return "$status"
}

mkdir -p "$SITE_DIR"
cd "$SITE_DIR"

if [ "${ACCOUNTS_ONLY:-}" = "1" ]; then setup_tool users; exit 0; fi
if [ "${CANCEL_ONLY:-}" = "1" ]; then setup_tool cancel; exit 0; fi
if [ "${COUNTS_ONLY:-}" = "1" ]; then setup_tool counts; exit 0; fi
if [ "${TIDY_ONLY:-}" = "1" ]; then setup_tool tidy; exit 0; fi
if [ "${SETUP_ONLY:-}" = "1" ]; then setup_tool setup; exit 0; fi

# The release archive, from GitHub (the slow line gets retries).
if [ -z "${APP_ZIP:-}" ]; then
  APP_ZIP="$(mktemp --suffix=.zip)"
  curl -fsSL --retry 5 --retry-delay 5 --retry-all-errors -o "$APP_ZIP" \
    "https://github.com/orangehrm/orangehrm/releases/download/v${APP_VERSION}/orangehrm-${APP_VERSION}.zip"
fi
UNPACK="$(mktemp -d)"
unzip -q "$APP_ZIP" -d "$UNPACK"
cp -a "$UNPACK/orangehrm-${APP_VERSION}/." .
rm -rf "$UNPACK"

# The release root is the web root: the application answers at /web/index.php.
# Node.js 24, the line of the Webship Workspace (the site needs none: the release
# carries its built assets).
ddev config --project-type=php --docroot="" --project-name="$PROJECT_NAME" --php-version="$PHP_VERSION" \
  --nodejs-version=24 --webserver-type=apache-fpm --timezone=UTC
if [ -n "$MEMORY_LIMIT" ]; then
  cat > .ddev/docker-compose.memory.yaml <<YAML
# The memory cap of the containers of this project.
services:
  web:
    mem_limit: ${MEMORY_LIMIT}
  db:
    mem_limit: ${MEMORY_LIMIT}
YAML
fi
if [ -n "${START_LOCK:-}" ]; then
  flock -x "$START_LOCK" ddev start -y < /dev/null
else
  ddev start -y < /dev/null
fi
SITE_URL="$(ddev describe -j | python3 -c "import json,sys; print(json.load(sys.stdin)['raw']['primary_url'])")"

# The installer reads its answers from installer/cli_install_config.yaml and
# removes the file when it is done (it holds the passwords). The file is written
# only its owner can read; the first account is the administrator below.
(umask 077; cat > installer/cli_install_config.yaml <<YAML
database:
  hostName: db
  hostPort: 3306
  databaseName: db
  privilegedDatabaseUser: db
  privilegedDatabasePassword: db
  useSameDbUserForOrangeHRM: y
  orangehrmDatabaseUser: ~
  orangehrmDatabasePassword: ~
  isExistingDatabase: y
  enableDataEncryption: n
organization:
  name: Webship People
  country: US
instance:
  baseUrl: ${SITE_URL}/web/index.php
admin:
  adminUserName: administrator
  adminPassword: '${ACCOUNT_PASSWORD:-$DEFAULT_PASSWORD}'
  adminEmployeeFirstName: Ada
  adminEmployeeLastName: Lovegood
  workEmail: administrator@example.com
  contactNumber: ~
  registrationConsent: false
license:
  agree: y
YAML
)
ddev exec "php installer/cli_install.php" < /dev/null | grep -v '^$' || true
rm -f installer/cli_install_config.yaml
ddev exec "test -f lib/confs/Conf.php" < /dev/null

setup_tool setup

if [ -n "${GITHUB_ENV:-}" ]; then
  echo "LAUNCH_URL=$SITE_URL" >> "$GITHUB_ENV"
fi
echo "Built release ${APP_VERSION} at $SITE_URL (sign in: $SITE_URL/web/index.php/auth/login)"
