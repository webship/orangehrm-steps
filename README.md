<p align="center"><img src="https://raw.githubusercontent.com/webship/orangehrm-steps/2.0.x/assets/logo.png" alt="OrangeHRM logo" width="140"></p>

# orangehrm-steps

[![Test](https://github.com/webship/orangehrm-steps/actions/workflows/test.yml/badge.svg)](https://github.com/webship/orangehrm-steps/actions/workflows/test.yml)

<!-- links:start -->
**Links:** [npm](https://www.npmjs.com/package/@webship-js/orangehrm-steps) · [GitHub](https://github.com/webship/orangehrm-steps) · [Issues](https://github.com/webship/orangehrm-steps/issues) · [Changelog](https://github.com/webship/orangehrm-steps/blob/2.0.x/CHANGELOG.md) · [Webship-js](https://webship.co/docs/webship-js/2.0.x)
<!-- links:end -->

Cucumber step definitions for testing HR sites made with OrangeHRM Starter (5.x), the open-source HR system, with
[webship-js](https://webship.co/docs/webship-js/2.0.x), a BDD browser automation harness built on Playwright and
Cucumber-js. The pack covers what the system gives every HR team:

- **the session**: the sign-in form and its refusal, who is signed in (the user menu), signing out, the modules of
  the main menu each role gets, and the menus of a module;
- **forms**: a field found by its label (or its placeholder) as the form shows it, text and dates typed, the
  system's own lists and type-ahead boxes chosen from the way a person chooses, options checked, the errors under the
  fields and the notice after a save;
- **lists**: the rows of a list and their cells, the number of records it counts, a button of a row (Approve,
  Cancel, View), a row opened or deleted (confirmed);
- **employees**: an employee added with an id, the personal details filled in and saved, the employee list searched;
- **leave**: leave applied for, the balance, the leave approved by the supervisor, cancelled by the employee;
- **timesheets**: hours logged on the days of the week for a project and an activity, saved, submitted, approved by
  the supervisor, reset, rejected;
- **the system users list** of the administration, **recruitment** (a candidate for a vacancy, shortlisted, deleted)
  and **the directory**.

Each step waits for what a person waits for (the next page, the rows of a list, a notice, the options of a list). No
step waits on the clock.

No step phrase names the system: a scenario reads `When I apply for "Webship Annual" leave from "2027-03-01" to
"2027-03-02"` and `Then the leave balance should be "10.00 Day(s)"`.

OrangeHRM is under the GPL-3.0 licence. The pack's test data (in [`site/`](site)) is made up: three accounts, six
employees, a leave type with a balance, a customer with a project and an activity, and a vacancy.

CI builds that site with [DDEV](https://ddev.com) on the runner, runs the whole suite against it twice on every push and
pull request (Node.js 24 and 26), checks after each run that the site holds what it held before, then runs the
assertions that must fail. See [The test site](#the-test-site) and
[`.github/workflows/test.yml`](.github/workflows/test.yml).

## Logging in first

Most scenarios start by signing in, so these are the steps to know first:

| Step | What it does |
| --- | --- |
| `Given I log in as "employee"` | Signs in as an account of the users registry, by its handle, through the sign-in form; fails when the site refuses it |
| `When I try to log in with the username "employee" and the password "…"` | Sends the sign-in form as typed and asserts nothing: for scenarios about the sign-in itself |
| `Then the sign-in should be refused with "Invalid credentials"` | The refusal on the sign-in form |
| `Then I should be logged in as "employee"` / `Then I should be logged in` / `should not be logged in` | The user menu names the employee of the account |
| `When I log out` | The user menu, then "Logout" |

```gherkin
Scenario: An employee signs in and out
  Given I log in as "employee"
  Then I should be logged in as "employee"
  And the main menu should not offer "Admin"
  When I log out
  Then I should not be logged in
```

## From nothing to a green run

What the machine needs: Docker, [DDEV](https://ddev.com), git, and Node.js 24 or later with npm. The site runs in one
DDEV project (a web and a database container, about 350 MB of memory together).

**1. The site.** Either way makes the same site: OrangeHRM 5.9.1 with the accounts `administrator`, `supervisor` and
`employee`, the made-up employees, the leave type and balances, the project and the vacancy (see
[The test site](#the-test-site)).

The pack's own build script (the one CI runs) makes it in a DDEV project; its accounts have the password
`dD.123123ddd`:

```bash
git clone https://github.com/webship/orangehrm-steps.git
SITE_DIR="$PWD/orangehrm-site" orangehrm-steps/.github/scripts/build-ddev-site.sh
```

The site answers at `https://orangehrmsteps.ddev.site/web/index.php`.

In the [Webship Workspace](https://github.com/webship/workspace) (container-based, DDEV by default), its plugin for this
system builds the same site in a sites folder and wires this pack into the testing setup of the site. Its accounts are
the same three, with the workspace's shared password. A new workspace has the `dev/` sites folder:

```bash
bash core/scripts/plugins.sh --require @webship.co/workspace-orangehrm --with-needs
bash core/scripts/plugins.sh --activate orangehrm --with-needs
bash core/scripts/plugins.sh --install orangehrm
bash dev/cmd-orangehrm-project.sh orangehrmsite --install --add-users
bash dev/cmd-tools-testing.sh orangehrmsite --run
```

That site answers at `https://orangehrmsite.ddev.site/web/index.php`.

**2. A test project.**

```bash
mkdir hr-tests && cd hr-tests
npm init -y
npm install --save-dev webship-js @webship-js/orangehrm-steps
npx init-webship-js
```

**3. `cucumber.js`.** Add the pack's step definitions after webship-js's own, and give the world its parameters:

```javascript
requireModule: ['tsx/cjs'],
require: [
  'node_modules/webship-js/tests/step-definitions/**/*.js',
  'node_modules/@webship-js/orangehrm-steps/tests/step-definitions/**/*.js',
],
tags: process.env.CUCUMBER_TAGS || 'not @wip and not @must-fail',
worldParameters: {
  // The browser logs "Failed to load resource ... status of N" for an answer with an error status: the sign-in the
  // site refuses (401), a page a role may not open (403), a form the site refuses (400, 422).
  javascript: { mode: 'warn', levels: ['error'], ignore: 'status of (400|401|403|404|422)' },
  launchUrl: process.env.LAUNCH_URL || 'https://orangehrmsteps.ddev.site',
  // By handle; the username is the handle (WEBSHIP_USER_<HANDLE>_USERNAME and _PASSWORD replace them). `name` is the
  // employee the account belongs to, as the user menu shows it.
  users: {
    administrator: { password: 'dD.123123ddd', name: 'Ada Lovegood' },
    supervisor: { password: 'dD.123123ddd', name: 'Sam Supervisor' },
    employee: { password: 'dD.123123ddd', name: 'Emma Employee' },
  },
  // The waits of the pack's steps, in milliseconds: an element about to be used, what a step waits to see after an
  // action, a page to load. WEBSHIP_WAIT_LOOKUP, WEBSHIP_WAIT_STEP and WEBSHIP_WAIT_PAGE win.
  timeouts: { lookup: 5000, step: 15000, page: 30000 },
  // The path of the application under launchUrl: '/web/index.php' when the release folder is the web root (the
  // build's), '/index.php' or '' when the release's web/ folder is.
  hr: { appPath: '/web/index.php' },
  // … webship-js's own parameters (minWaitTime, screenshot …)
},
```

This repository's own [`cucumber.js`](cucumber.js) is a whole example.

**4. A feature.** Copy one of the pack's features (they ship in
`node_modules/@webship-js/orangehrm-steps/tests/features/`) into your `tests/features/`, or write one:

```gherkin
Feature: The employee list
  Scenario: The list finds an employee and shows her supervisor
    Given I log in as "administrator"
    When I search the employee list for "Emma Employee"
    Then the list should count 1 record
    And the list should have a row with:
      | First (& Middle) Name | Last Name | Supervisor     |
      | Emma                  | Employee  | Sam Supervisor |
```

**5. Run.** Set `LAUNCH_URL` to the site's address (the default is the build script's), and run:

```bash
LAUNCH_URL=https://orangehrmsteps.ddev.site npx cucumber-js
LAUNCH_URL=https://orangehrmsite.ddev.site npx cucumber-js      # the Workspace's site
npx cucumber-js tests/features/leave.feature                    # one feature
CUCUMBER_TAGS=@leave npx cucumber-js                            # one tag
```

## Install

```bash
npm install --save-dev webship-js @webship-js/orangehrm-steps
```

Then add its steps to `cucumber.js`, after those of webship-js, as in [From nothing to a green run](#from-nothing-to-a-green-run).

The pack shares no phrase with webship-js, and loads beside the visual comparison pack (`@webship-js/diffy-steps`).
Packs for other systems use some of the same words (`I log out`, `I should be logged in as "…"`, `I enter "…" in the "…"
field`): a project that tests two systems loads each pack in a profile of its own.

In the [Webship Workspace](https://webship.co/docs/webship-workspace/1.0.x) (container-based, DDEV by default), the
[`@webship.co/workspace-orangehrm`](https://github.com/webship/workspace-orangehrm) plugin builds a site and wires this
pack into its tests: see [its Install section](https://github.com/webship/workspace-orangehrm#install).

## Steps

Each step's JSDoc in [`tests/step-definitions/`](tests/step-definitions) gives five ways to write it and what it says
when it fails.

### Menus and pages

| Step | What it does |
| --- | --- |
| `When I open the menu "Leave"` / `… "Leave" > "My Leave"` / `… "Time" > "Timesheets" > "My Timesheets"` | A module of the main menu, then an item of its top menu and of that item's list |
| `Then the main menu should offer "Admin"` / `should not offer` | The modules of the main menu, which depend on the role |
| `Then I should see the page "Personal Details"` / `should not see` | A heading of the page |

### Forms

| Step | What it does |
| --- | --- |
| `When I enter "DL-4410" in the "Driver's License Number" field` / `… in the "Personal Details" section` | Types into a field found by its label or placeholder; a date as the form shows it (`yyyy-mm-dd`) |
| `When I choose "Webship Annual" in the "Leave Type" field` / `… by typing "Emma"` | Opens one of the system's lists, or types into a type-ahead box, and picks the option |
| `Then the "Gender" field should show "Female"` / `should not show` | The value of a field, a list or a set of options |
| `When I check the "Female" option` / `uncheck` | A radio button or a checkbox, by its label |
| `Then the "Last Name" field should show the error "Required"` / `should not show` | The error under a field |
| `Then I should see the notice "Successfully Saved"` / `should not see` | The notice after a save, a delete or an action |
| `When I press "Save" in the "Personal Details" section` | A button of one part of a page |
| `When I confirm the deletion` | The "Yes, Delete" of the dialog |

### Lists

| Step | What it does |
| --- | --- |
| `Then the list should have a row with:` and a table with a header / `should not have` / `Then the list in the "…" section should have …` | Each row of the table is a row of the list holding those cells |
| `Then the list should count 6 records` | The "(6) Records Found" of the list; "No Records Found" is 0 |
| `When I press "Approve" in the row "Emma Employee"` | A button of the row that holds a text and that button |
| `When I open the row "Lina"` / `When I delete the row "Webship Test Kai"` | The row's edit icon (or the row itself); the row's delete icon, confirmed |
| `When I search the employee list for "Lina Hart"` | The employee list, searched by name |
| `When I search the directory for "Emma Employee"` / `Then the directory should show "Emma Employee"` / `should not show` | The directory and its cards |

### Employees, leave and time

| Step | What it does |
| --- | --- |
| `When I add the employee "Webship Test Nora Quill" with the id "9001"` | The "Add Employee" form (the last word is the last name), saved; the employee's details open |
| `When I apply for "Webship Annual" leave from "2027-03-01" to "2027-03-02" with the comment "…"` | The "Apply Leave" form, sent; fails with the site's answer when it is refused |
| `Then the leave balance should be "12.00 Day(s)"` | The balance the "Apply Leave" form shows for the chosen leave type |
| `When I log "8:00" hours on "Mon" for the project "Payroll Revamp" and the activity "Development"` | A row of the timesheet being edited, found or added; `""` clears the day |
| `When I remove the timesheet row "Payroll Revamp"` | The row's delete icon |
| `Then the timesheet should show "08:00" on "Mon" for "Payroll Revamp"` / `… on "Total" …` / `should not show` | The hours of a row on a day, or its total |
| `When I open the timesheet of "Emma Employee"` | The "Employee Timesheets" page, the employee chosen, "View" |
| `Then the page should show the status "Approved"` / `should not show` | The status of a timesheet or a candidate |

## Rules of a suite

- **Accounts are configuration.** The build makes them; a scenario never creates or deletes one.
- **What a scenario makes, it removes**: an employee or a candidate is deleted at the end of its scenario, leave is
  cancelled, the hours of a timesheet are cleared and the timesheet rejected. Name employees and candidates "Webship
  Test …": the build's `TIDY_ONLY=1` removes those, the open leave of the employee and the employee's timesheets.
- **The made-up records of the build are read, never changed.**
- **Dates are relative**: leave is applied for a week from today (`[relative:+7 days#YYYY-MM-DD]`), so a run never
  meets leave of its own in the past.

## What the site does that a suite meets

- The forms are drawn after the page loads and fill their fields from the site a moment later: the steps wait for
  the field and its value.
- Its lists and type-ahead boxes are not the browser's own: a list opens on a click and offers its options in a
  pop-up; a type-ahead box asks the site for options after typing. The steps choose the way a person does.
- Labels are drawn next to their fields, not tied to them: a field is found by the label of its group.
- Leave that is pending already counts against the balance; a cancelled request stays in the list with the status
  "Cancelled".
- The timesheet of the current week is made when its page is first opened. An approved timesheet can only be reset by
  an administrator, and goes back to "Submitted", not to its first state.

## Users and roles

| User | Role | What they can do |
| --- | --- | --- |
| `administrator` | Admin (employee Ada Lovegood) | Everything |
| `supervisor` | ESS (employee Sam Supervisor) | Their own records, and the leave and timesheets of the employees they supervise |
| `employee` | ESS (employee Emma Employee, supervised by Sam Supervisor) | Their own records, leave and timesheets, the directory |

## The test site

The build script [`.github/scripts/build-ddev-site.sh`](.github/scripts/build-ddev-site.sh) makes the site in a DDEV
project of type `php` served by Apache, PHP 8.3, MariaDB, each container capped at 1 GB:

1. the release archive of OrangeHRM 5.9.1 from its GitHub releases, unpacked as the web root;
2. the system's own command-line installer (`installer/cli_install.php`), with the administrator account and no
   registration with the vendor;
3. the test data, made through the site's own REST API by
   [`site/tools/webship-test-setup.php`](site/tools/webship-test-setup.php): the leave period and the timesheet
   period, the employees Sam Supervisor, Emma Employee, Lina Hart, Omar Haddad and Noor Saleh, the accounts
   `supervisor` and `employee`, Sam as Emma's supervisor, the job title "Software Engineer", the employment status
   "Full-Time", the leave type "Webship Annual" with 12 days for Emma in this and the next leave period, every day
   a working day, the customer "Harbor Tech Partners" with the project "Payroll Revamp" and its activity "Development",
   and the vacancy "Junior Developer" with Sam as its hiring manager.

The test data tool ships in the npm package too (`site/`): the Webship Workspace's builder takes it from there.

Settings: `PROJECT_NAME`, `SITE_DIR`, `PHP_VERSION`, `APP_VERSION`, `ACCOUNT_PASSWORD`, `MEMORY_LIMIT`, `START_LOCK`;
`ACCOUNTS_ONLY=1` makes the accounts again, `COUNTS_ONLY=1` prints what the site holds, `TIDY_ONLY=1` removes the
records a stopped run left behind.

## Not covered

- Attendance (punch in and out), claims, performance reviews, Buzz, the dashboard's widgets, reports, the leave
  entitlement forms, file attachments, the corporate branding settings, the plugins of other editions, sign-in
  through an outside identity provider, other languages than English.

## Licence

MIT, see [LICENSE](LICENSE).

---

Logo: the system's own mark, `web/images/ohrm_logo.png` of the OrangeHRM 5.9.1 release (GPL-3.0), scaled down.
