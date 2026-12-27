<?php

/**
 * The test data of @webship-js/orangehrm-steps, made through the HR system's
 * own REST API (the one its pages call), signed in as the administrator.
 *
 * Run inside the web container, from the release root:
 *   WEBSHIP_TEST_PASSWORD_FILE=<file> php webship-test-setup.php <command>
 *
 * Commands:
 *   setup   the settings, the employees, the accounts, the leave, time and
 *           recruitment data below (each part only when it is missing)
 *   users   make the accounts again (create or reset their password)
 *   cancel  remove the accounts supervisor and employee (their employees stay)
 *   counts  print what the site holds, one line per kind, to compare runs
 *   tidy    remove what a stopped run left behind: "Webship Test" employees
 *           and candidates, open leave of the employees below, their
 *           timesheets
 *
 * The password of the accounts is read from the file WEBSHIP_TEST_PASSWORD_FILE
 * (never from a command line); the caller removes the file.
 *
 * Every name here is made up.
 */

const BASE = 'http://localhost/web/index.php';
const ADMIN = 'administrator';
const LEAVE_TYPE = 'Webship Annual';
const ENTITLEMENT_DAYS = 12;
const JOB_TITLE = 'Software Engineer';
const EMPLOYMENT_STATUS = 'Full-Time';
const CUSTOMER = 'Harbor Tech Partners';
const PROJECT = 'Payroll Revamp';
const ACTIVITY = 'Development';
const VACANCY = 'Junior Developer';

/** The employees of the site: first, last, id; the accounts name theirs. */
const EMPLOYEES = [
    'supervisor' => ['Sam', 'Supervisor', '0002'],
    'employee' => ['Emma', 'Employee', '0003'],
    'lina' => ['Lina', 'Hart', '0004'],
    'omar' => ['Omar', 'Haddad', '0005'],
    'noor' => ['Noor', 'Saleh', '0006'],
];

/** The accounts the build makes besides the installer's administrator: handle => employee key. */
const ACCOUNTS = ['supervisor' => 'supervisor', 'employee' => 'employee'];

function fail(string $message): void
{
    fwrite(STDERR, "webship-test-setup: $message\n");
    exit(1);
}

function password(): string
{
    $file = getenv('WEBSHIP_TEST_PASSWORD_FILE');
    if (!$file || !is_readable($file)) {
        fail('WEBSHIP_TEST_PASSWORD_FILE names no readable file.');
    }
    return trim(file_get_contents($file));
}

/** One HTTP client with a cookie jar: the session of the administrator. */
final class Client
{
    private $jar;

    public function __construct()
    {
        $this->jar = tempnam(sys_get_temp_dir(), 'ohrm');
    }

    public function __destruct()
    {
        @unlink($this->jar);
    }

    public function raw(string $method, string $path, $body = null, array $headers = []): array
    {
        $ch = curl_init(BASE . $path);
        curl_setopt_array($ch, [
            CURLOPT_CUSTOMREQUEST => $method,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_COOKIEJAR => $this->jar,
            CURLOPT_COOKIEFILE => $this->jar,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_HTTPHEADER => $headers,
        ]);
        if ($body !== null) {
            curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
        }
        $text = curl_exec($ch);
        $status = curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        $location = curl_getinfo($ch, CURLINFO_REDIRECT_URL);
        curl_close($ch);
        if ($text === false) {
            fail("$method $path: no answer from the site.");
        }
        return [$status, $text, $location];
    }

    public function login(string $username, string $password): void
    {
        [, $html] = $this->raw('GET', '/auth/login');
        if (!preg_match('/:token="&quot;([^&]+)&quot;"/', $html, $m)) {
            fail('the sign-in page carries no form token.');
        }
        [$status, , $location] = $this->raw('POST', '/auth/validate', http_build_query([
            '_token' => $m[1], 'username' => $username, 'password' => $password,
        ]));
        if ($status !== 302 || strpos((string)$location, '/auth/login') !== false) {
            fail("the site refused the sign-in of \"$username\" (check the account and its password).");
        }
    }

    public function api(string $method, string $path, ?array $data = null, array $ok = [200]): array
    {
        [$status, $text] = $this->raw($method, '/api/v2' . $path, $data === null ? null : json_encode($data), ['Content-Type: application/json', 'Accept: application/json']);
        if (!in_array($status, $ok, true)) {
            fail("$method $path answered $status: " . substr(preg_replace('/\s+/', ' ', $text), 0, 300));
        }
        $json = json_decode($text, true);
        return is_array($json) ? $json : [];
    }

    /** Every item of a list endpoint. */
    public function all(string $path): array
    {
        $sep = strpos($path, '?') === false ? '?' : '&';
        return $this->api('GET', $path . $sep . 'limit=0')['data'] ?? [];
    }
}

function db(): PDO
{
    return new PDO('mysql:host=db;dbname=db;charset=utf8mb4', 'db', 'db', [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
}

function findBy(array $items, string $key, $value): ?array
{
    foreach ($items as $item) {
        if (($item[$key] ?? null) === $value) {
            return $item;
        }
    }
    return null;
}

/** The employees of EMPLOYEES by key: empNumber, made when missing. */
function employees(Client $c): array
{
    $numbers = [];
    $existing = $c->all('/pim/employees?includeEmployees=onlyCurrent');
    foreach (EMPLOYEES as $key => [$first, $last, $id]) {
        $found = findBy($existing, 'employeeId', $id);
        if (!$found) {
            $found = $c->api('POST', '/pim/employees', ['firstName' => $first, 'middleName' => '', 'lastName' => $last, 'employeeId' => $id])['data'];
        }
        $numbers[$key] = $found['empNumber'];
    }
    return $numbers;
}

function users(Client $c, array $numbers, string $password): void
{
    $existing = $c->all('/admin/users');
    foreach (ACCOUNTS as $handle => $key) {
        $found = findBy($existing, 'userName', $handle);
        if ($found) {
            $c->api('PUT', '/admin/users/' . $found['id'], [
                'username' => $handle, 'password' => $password, 'changePassword' => true,
                'status' => true, 'userRoleId' => 2, 'empNumber' => $numbers[$key],
            ]);
        } else {
            $c->api('POST', '/admin/users', [
                'username' => $handle, 'password' => $password, 'status' => true, 'userRoleId' => 2, 'empNumber' => $numbers[$key],
            ]);
        }
        echo "account $handle\n";
    }
}

function setup(Client $c, string $password): void
{
    // The leave period (the calendar year) and the week of the timesheets (from Monday).
    if (!($c->api('GET', '/leave/leave-period')['meta']['leavePeriodDefined'] ?? false)) {
        $c->api('PUT', '/leave/leave-period', ['startMonth' => 1, 'startDay' => 1]);
    }
    // (Its API tells no "defined"; the site's own setting does.)
    if (db()->query("SELECT value FROM hs_hr_config WHERE name = 'timesheet_period_set'")->fetchColumn() !== 'Yes') {
        $c->api('PUT', '/time/time-sheet-period', ['startDay' => 1]);
    }

    $numbers = employees($c);
    users($c, $numbers, $password);

    // Sam Supervisor is the supervisor of Emma Employee.
    $supervisors = $c->all('/pim/employees/' . $numbers['employee'] . '/supervisors');
    if (!array_filter($supervisors, fn ($s) => ($s['supervisor']['empNumber'] ?? null) === $numbers['supervisor'])) {
        $c->api('POST', '/pim/employees/' . $numbers['employee'] . '/supervisors', ['empNumber' => $numbers['supervisor'], 'reportingMethodId' => 1]);
    }

    // A job title and the employment status the forms offer.
    $title = findBy($c->all('/admin/job-titles'), 'title', JOB_TITLE)
        ?? $c->api('POST', '/admin/job-titles', ['title' => JOB_TITLE, 'description' => '', 'note' => ''])['data'];
    if (!findBy($c->all('/admin/employment-statuses'), 'name', EMPLOYMENT_STATUS)) {
        $c->api('POST', '/admin/employment-statuses', ['name' => EMPLOYMENT_STATUS]);
    }

    // The leave type and the entitlement of the employee in the current period.
    $type = findBy($c->all('/leave/leave-types'), 'name', LEAVE_TYPE)
        ?? $c->api('POST', '/leave/leave-types', ['name' => LEAVE_TYPE, 'situational' => false])['data'];
    // In the current period and the next one, so a date a week from today is covered at the end of a year.
    $current = $c->api('GET', '/leave/leave-period')['meta']['currentLeavePeriod'];
    $next = [
        'startDate' => date('Y-m-d', strtotime($current['startDate'] . ' +1 year')),
        'endDate' => date('Y-m-d', strtotime($current['endDate'] . ' +1 year')),
    ];
    foreach ([$current, $next] as $period) {
        $entitlements = $c->all('/leave/leave-entitlements?empNumber=' . $numbers['employee'] . '&leaveTypeId=' . $type['id']
            . '&fromDate=' . $period['startDate'] . '&toDate=' . $period['endDate']);
        if (!$entitlements) {
            $c->api('POST', '/leave/leave-entitlements', [
                'empNumber' => $numbers['employee'], 'leaveTypeId' => $type['id'],
                'fromDate' => $period['startDate'], 'toDate' => $period['endDate'], 'entitlement' => ENTITLEMENT_DAYS,
            ]);
        }
    }
    // Every day of the week is a working day, so leave on a date relative to today always counts.
    $c->api('PUT', '/leave/workweek', [
        'monday' => 0, 'tuesday' => 0, 'wednesday' => 0, 'thursday' => 0, 'friday' => 0, 'saturday' => 0, 'sunday' => 0,
    ]);

    // A customer, its project and an activity for the timesheets.
    $customer = findBy($c->all('/time/customers'), 'name', CUSTOMER)
        ?? $c->api('POST', '/time/customers', ['name' => CUSTOMER])['data'];
    $project = findBy($c->all('/time/projects'), 'name', PROJECT)
        ?? $c->api('POST', '/time/projects', ['name' => PROJECT, 'customerId' => $customer['id'], 'projectAdminsEmpNumbers' => []])['data'];
    if (!findBy($c->all('/time/project/' . $project['id'] . '/activities'), 'name', ACTIVITY)) {
        $c->api('POST', '/time/project/' . $project['id'] . '/activities', ['name' => ACTIVITY]);
    }

    // A vacancy with Sam Supervisor as its hiring manager.
    if (!findBy($c->all('/recruitment/vacancies'), 'name', VACANCY)) {
        $c->api('POST', '/recruitment/vacancies', [
            'name' => VACANCY, 'jobTitleId' => $title['id'], 'employeeId' => $numbers['supervisor'],
            'numOfPositions' => 2, 'status' => true, 'isPublished' => false,
        ]);
    }
    echo "test data ready\n";
}

function cancel(Client $c): void
{
    $ids = [];
    foreach ($c->all('/admin/users') as $user) {
        if (isset(ACCOUNTS[$user['userName']])) {
            $ids[] = $user['id'];
            echo "removed account {$user['userName']}\n";
        }
    }
    if ($ids) {
        $c->api('DELETE', '/admin/users', ['ids' => $ids]);
    }
}

function counts(): void
{
    $pdo = db();
    $one = fn (string $sql) => $pdo->query($sql)->fetchColumn();
    $lines = [
        'accounts' => $one('SELECT COUNT(*) FROM ohrm_user WHERE deleted = 0'),
        'employees' => $one('SELECT COUNT(*) FROM hs_hr_employee WHERE purged_at IS NULL'),
        'supervisors' => $one('SELECT COUNT(*) FROM hs_hr_emp_reportto'),
        // Leave that is not cancelled (a scenario cancels what it applies for).
        'open leave days' => $one('SELECT ROUND(COALESCE(SUM(length_days), 0), 2) FROM ohrm_leave WHERE status <> 0'),
        'entitled days' => $one('SELECT ROUND(COALESCE(SUM(no_of_days), 0), 2) FROM ohrm_leave_entitlement WHERE deleted = 0'),
        'used days' => $one('SELECT ROUND(COALESCE(SUM(days_used), 0), 2) FROM ohrm_leave_entitlement WHERE deleted = 0'),
        // Hours in timesheets, and timesheets waiting for approval or approved (a scenario clears the hours it logs
        // and takes back the timesheet it submits).
        'timesheet hours' => $one('SELECT COALESCE(SUM(duration), 0) FROM ohrm_timesheet_item'),
        'timesheets submitted or approved' => $one("SELECT COUNT(*) FROM ohrm_timesheet WHERE state IN ('SUBMITTED', 'APPROVED')"),
        'candidates' => $one('SELECT COUNT(*) FROM ohrm_job_candidate'),
        'vacancies' => $one('SELECT COUNT(*) FROM ohrm_job_vacancy'),
    ];
    foreach ($lines as $name => $value) {
        echo "$name: $value\n";
    }
}

function tidy(Client $c, array $numbers): void
{
    $made = array_filter($c->all('/pim/employees?includeEmployees=currentAndPast&nameOrId=Webship%20Test'), fn ($e) => stripos($e['firstName'] . ' ' . $e['lastName'], 'Webship Test') !== false);
    if ($made) {
        $c->api('DELETE', '/pim/employees', ['ids' => array_values(array_map(fn ($e) => $e['empNumber'], $made))]);
        echo 'removed employees: ' . count($made) . "\n";
    }
    $candidates = array_filter($c->all('/recruitment/candidates'), fn ($e) => stripos($e['firstName'] . ' ' . $e['lastName'], 'Webship Test') !== false);
    if ($candidates) {
        $c->api('DELETE', '/recruitment/candidates', ['ids' => array_values(array_map(fn ($e) => $e['id'], $candidates))]);
        echo 'removed candidates: ' . count($candidates) . "\n";
    }
    $pdo = db();
    $open = $pdo->query('SELECT DISTINCT leave_request_id FROM ohrm_leave WHERE status IN (1, 2) AND emp_number = ' . (int)$numbers['employee'])->fetchAll(PDO::FETCH_COLUMN);
    foreach ($open as $id) {
        $c->api('PUT', '/leave/employees/leave-requests/' . (int)$id, ['action' => 'CANCEL']);
    }
    if ($open) {
        echo 'cancelled leave requests: ' . count($open) . "\n";
    }
    // The timesheets of the employee have no delete in the API: removed in the database.
    $emp = (int)$numbers['employee'];
    $pdo->exec("DELETE i FROM ohrm_timesheet_item i JOIN ohrm_timesheet t ON t.timesheet_id = i.timesheet_id WHERE t.employee_id = $emp");
    $pdo->exec("DELETE l FROM ohrm_timesheet_action_log l JOIN ohrm_timesheet t ON t.timesheet_id = l.timesheet_id WHERE t.employee_id = $emp");
    $removed = $pdo->exec("DELETE FROM ohrm_timesheet WHERE employee_id = $emp");
    if ($removed) {
        echo "removed timesheets: $removed\n";
    }
    echo "tidy\n";
}

$command = $argv[1] ?? '';
if ($command === 'counts') {
    counts();
    exit(0);
}
if (!in_array($command, ['setup', 'users', 'cancel', 'tidy'], true)) {
    fail('usage: php webship-test-setup.php setup|users|cancel|counts|tidy');
}
$password = password();
$client = new Client();
$client->login(ADMIN, $password);
switch ($command) {
    case 'setup':
        setup($client, $password);
        break;
    case 'users':
        users($client, employees($client), $password);
        break;
    case 'cancel':
        cancel($client);
        break;
    case 'tidy':
        tidy($client, employees($client));
        break;
}
