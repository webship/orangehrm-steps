/**
 * @file The records of the HR system: an employee added, leave applied for and its balance, a timesheet's hours and
 * the status a record page shows (a timesheet, a candidate).
 */
const { When, Then } = require('@cucumber/cucumber');
const h = require('./hr-helpers');

/**
 * Add an employee through the "Add Employee" form: the last word of the name is the last name, the rest the first
 * name; "with the id" sets the employee id (else the form's own next one). The step waits for the new employee's
 * "Personal Details" page and fails with the form's own message when it refuses.
 *
 * Example #1: When I add the employee "Webship Test Nora Quill"
 * Example #2: When I add the employee "Webship Test Kai Rivers" with the id "9001"
 * Example #3: And we add the employee "Webship Test Nora Quill" with the id "9002"
 * Example #4: When add the employee "Webship Test Mia Stone"
 * Example #5: Given I add the employee "Webship Test Nora Quill"
 */
When(/^(?:I |we )*add the employee "([^"]*)"(?: with the id "([^"]*)")?$/, async function (name, id) {
  const words = h.clean(name).split(' ');
  if (words.length < 2) {
    throw h.failure(this.page, `"${name}" is not a full name: the form needs a first and a last name.`, {
      hint: 'give a first and a last name: When I add the employee "Webship Test Nora Quill"',
    });
  }
  const last = words.pop();
  await h.openPage(this, '/pim/addEmployee');
  await h.enterInField(this, 'First Name', words.join(' '));
  await h.enterInField(this, 'Last Name', last);
  if (id !== undefined) await h.enterInField(this, 'Employee Id', id);
  await h.pressIn(this, this.page.locator('form'), 'Save', 'in the "Add Employee" form');
  const details = this.page.getByRole('heading', { name: 'Personal Details', exact: true });
  const errors = this.page.locator(h.sel(this, 'hr field error'));
  try {
    await details.or(errors).first().waitFor({ state: 'visible', timeout: h.waitBudget(this, 'page') });
  } catch (e) {
    if (!h.isTimeout(e)) throw e;
  }
  if (!(await details.isVisible())) {
    const messages = await h.visibleTexts(errors);
    throw h.failure(this.page, `The employee "${name}" was not added.`, {
      found: messages.length ? `the form says ${h.quoted(messages)}` : `the notices ${h.quoted(await h.notices(this))}`,
      hint: 'an employee id must be new; leave it out to take the form\'s own.',
    });
  }
  // The page fills its form from the record a moment after it shows.
  const first = await h.findField(this, 'First Name');
  await h.eventually(this, () => first.input.inputValue(), (v) => v === words.join(' '), {
    message: `The "Personal Details" page of "${name}" did not load its record.`,
    found: (v) => `the "First Name" field holds "${v}"`,
    hint: 'reload the page: When I reload the page',
  });
});

/**
 * Apply for leave through the "Apply Leave" form: the leave type, the first and the last day (a date as the form
 * takes it, or a relative date token), an optional comment; the step waits for the form's notice and fails with it
 * when the leave is refused (no balance, a day that already has leave).
 *
 * Example #1: When I apply for "Webship Annual" leave from "[relative:+7 days#YYYY-MM-DD]" to "[relative:+8 days#YYYY-MM-DD]"
 * Example #2: When I apply for "Webship Annual" leave from "2026-12-28" to "2026-12-29" with the comment "Webship test leave"
 * Example #3: And we apply for "Webship Annual" leave from "[relative:+7 days#YYYY-MM-DD]" to "[relative:+7 days#YYYY-MM-DD]"
 * Example #4: When apply for "Webship Annual" leave from "2027-01-04" to "2027-01-05"
 * Example #5: When I apply for "Webship Annual" leave from "[relative:+14 days#YYYY-MM-DD]" to "[relative:+16 days#YYYY-MM-DD]" with the comment "Webship test"
 */
When(/^(?:I |we )*apply for "([^"]*)" leave from "([^"]*)" to "([^"]*)"(?: with the comment "([^"]*)")?$/, async function (type, from, to, comment) {
  await h.openPage(this, '/leave/applyLeave');
  await h.chooseInField(this, 'Leave Type', type);
  await h.enterInField(this, 'From Date', from);
  // The form copies the first day into the last; the last day the scenario gives replaces it.
  await h.enterInField(this, 'To Date', to);
  if (comment !== undefined) await h.enterInField(this, 'Comments', comment);
  await h.pressIn(this, this.page.locator('form'), 'Apply', 'in the "Apply Leave" form');
  const toasts = this.page.locator(h.sel(this, 'hr notice'));
  const errors = this.page.locator(h.sel(this, 'hr field error'));
  try {
    await toasts.or(errors).first().waitFor({ state: 'visible', timeout: h.waitBudget(this, 'step') });
  } catch (e) {
    if (!h.isTimeout(e)) throw e;
  }
  const shown = await h.notices(this);
  if (!shown.some((t) => t.includes('Successfully Saved'))) {
    const fieldErrors = await h.visibleTexts(errors);
    throw h.failure(this.page, `The leave from ${from} to ${to} was not applied for.`, {
      found: shown.length ? `the notices ${h.quoted(shown)}` : (fieldErrors.length ? `the form says ${h.quoted(fieldErrors)}` : 'no notice'),
      hint: 'the account needs a balance of that leave type in the leave period of the dates, and no other leave on those days.',
    });
  }
});

/**
 * The leave balance the "Apply Leave" form shows for the leave type chosen in it ("12.00 Day(s)"); leave waiting
 * for approval counts as taken.
 *
 * Example #1: Then the leave balance should be "12.00 Day(s)"
 * Example #2: Then the leave balance should be "10.00 Day(s)"
 * Example #3: And the leave balance should not be "0.00 Day(s)"
 * Example #4: Then leave balance should be "11.00 Day(s)"
 * Example #5: Then the leave balance should be "12.00 Day(s)"
 */
Then(/^(?:the )*leave balance should( not)* be "([^"]*)"$/, async function (negated, wanted) {
  const balance = this.page.locator(h.sel(this, 'hr leave balance'));
  const read = async () => (await h.visibleTexts(balance)).join(', ');
  await h.eventually(this, read, (value) => (value === h.clean(wanted)) === !negated, {
    message: negated ? `The leave balance is "${wanted}", but it should not be.` : `The leave balance is not "${wanted}".`,
    found: (value) => (value ? `it is "${value}"` : 'no leave balance on the page'),
    hint: 'open the "Apply Leave" form and choose the leave type first: When I choose "Webship Annual" in the "Leave Type" field',
  });
});

/** The timesheet table of the page (edit or view). */
async function timesheetTable(world, editable) {
  const table = world.page.locator(h.sel(world, editable ? 'hr timesheet editable' : 'hr timesheet')).first();
  try {
    await table.waitFor({ state: 'visible', timeout: h.waitBudget(world, 'page') });
  } catch (e) {
    if (!h.isTimeout(e)) throw e;
    throw h.failure(world.page, editable ? 'No timesheet is open for editing.' : 'There is no timesheet on the page.', {
      hint: editable ? 'open it for editing first: When I press "Edit"' : 'open a timesheet first: When I open the menu "Time" > "Timesheets" > "My Timesheets"',
    });
  }
  return table;
}

/** The column of a day ("Mon", "21 Mon", "2026-12-21" as "21") in the timesheet table, from its headers. */
async function dayColumn(world, table, day) {
  const headers = (await table.locator('thead th').allInnerTexts()).map(h.clean);
  const wanted = h.clean(day).toLowerCase();
  const index = headers.findIndex((t) => t.toLowerCase() === wanted || t.toLowerCase().split(' ').includes(wanted));
  if (index < 0) {
    throw h.failure(world.page, `The timesheet has no day "${day}".`, {
      found: `the columns ${h.quoted(headers)}`,
      hint: 'name a day as its column shows it: "Mon", "Tue", or the day of the month.',
    });
  }
  return index;
}

/**
 * Log hours in the timesheet open for editing: the row of the project (made from the first empty row, or a new one,
 * when the project has none yet), its activity, then the hours in the column of the day. The project is picked from
 * the names the type-ahead box offers ("Harbor Tech Partners - Payroll Revamp" holds "Payroll Revamp").
 *
 * Example #1: When I log "8:00" hours on "Mon" for the project "Payroll Revamp" and the activity "Development"
 * Example #2: When I log "4:30" hours on "Tue" for the project "Payroll Revamp" and the activity "Development"
 * Example #3: And we log "2" hours on "Wed" for the project "Payroll Revamp" and the activity "Development"
 * Example #4: When log "0:00" hours on "Mon" for the project "Payroll Revamp" and the activity "Development"
 * Example #5: When I log "7.5" hours on "Fri" for the project "Payroll Revamp" and the activity "Development"
 */
When(/^(?:I |we )*log "([^"]*)" hours on "([^"]*)" for the project "([^"]*)" and the activity "([^"]*)"$/, async function (hours, day, project, activity) {
  const page = this.page;
  const table = await timesheetTable(this, true);
  const column = await dayColumn(this, table, day);
  const rows = table.locator('tbody tr').filter({ has: page.locator(h.sel(this, 'hr autocomplete')) });
  const values = await rows.locator(h.sel(this, 'hr autocomplete')).evaluateAll((els) => els.map((e) => e.value));
  let index = values.findIndex((v) => v.includes(project));
  if (index < 0) index = values.findIndex((v) => !v);
  if (index < 0) {
    await h.pressIn(this, table, 'Add Row', 'in the timesheet');
    await rows.nth(values.length).waitFor({ state: 'visible', timeout: h.waitBudget(this, 'step') });
    index = values.length;
  }
  const row = rows.nth(index);
  const projectBox = row.locator(h.sel(this, 'hr autocomplete'));
  if (!(await projectBox.inputValue()).includes(project)) {
    await h.chooseOption(page, projectBox, project, {
      world: this, name: 'Project', type: project, exact: false, expect: false,
      hint: 'name a project the timesheet offers (an active project); the box offers "customer - project".',
    });
  }
  const activityBox = row.locator(h.sel(this, 'hr select value'));
  if (h.clean(await activityBox.innerText()) !== activity) {
    await h.chooseOption(page, row.locator(h.sel(this, 'hr select')), activity, {
      world: this, name: 'Activity', type: null, listbox: row.getByRole('listbox'),
      hint: `name an activity of the project "${project}", as its list shows it.`,
    });
  }
  const box = row.locator('td').nth(column).locator('input');
  await h.typeLocator(page, box, hours, { world: this, name: `the hours of ${day}`, leave: 'Tab', expect: false });
  await this.smartSettle();
});

/**
 * Remove the row of a project from the timesheet open for editing, with the row's delete button.
 *
 * Example #1: When I remove the timesheet row "Payroll Revamp"
 * Example #2: And we remove the timesheet row "Payroll Revamp"
 * Example #3: When remove the timesheet row "Payroll Revamp"
 * Example #4: When I remove the timesheet row "Harbor Tech Partners - Payroll Revamp"
 * Example #5: Then I remove the timesheet row "Payroll Revamp"
 */
When(/^(?:I |we )*remove the timesheet row "([^"]*)"$/, async function (project) {
  const page = this.page;
  const table = await timesheetTable(this, true);
  const rows = table.locator('tbody tr').filter({ has: page.locator(h.sel(this, 'hr autocomplete')) });
  const values = await rows.locator(h.sel(this, 'hr autocomplete')).evaluateAll((els) => els.map((e) => e.value));
  const index = values.findIndex((v) => v.includes(project));
  if (index < 0) {
    throw h.failure(page, `The timesheet has no row of the project "${project}".`, {
      found: `the rows ${h.quoted(values.map((v) => v || '(empty)'))}`,
      hint: 'log hours for the project first: When I log "8:00" hours on "Mon" for the project "Payroll Revamp" and the activity "Development"',
    });
  }
  await h.clickLocator(page, rows.nth(index).locator(h.sel(this, 'hr row delete')), `the delete button of the row "${project}"`, { world: this });
  await h.eventually(this, () => rows.locator(h.sel(this, 'hr autocomplete')).evaluateAll((els) => els.map((e) => e.value)), (now) => !now.some((v) => v.includes(project)), {
    message: `The row of the project "${project}" is still in the timesheet.`,
    found: (now) => `the rows ${h.quoted(now.map((v) => v || '(empty)'))}`,
    hint: 'the delete button of a row removes it from the form; save the timesheet after: When I press "Save"',
  });
});

/**
 * The hours a timesheet shows for a project on a day (its view, not the form): "08:00".
 *
 * Example #1: Then the timesheet should show "08:00" on "Mon" for "Payroll Revamp"
 * Example #2: Then the timesheet should show "04:30" on "Tue" for "Payroll Revamp"
 * Example #3: And the timesheet should not show "08:00" on "Wed" for "Payroll Revamp"
 * Example #4: Then timesheet should show "12:30" on "Total" for "Payroll Revamp"
 * Example #5: Then the timesheet should show "00:00" on "Sun" for "Payroll Revamp"
 */
Then(/^(?:the )*timesheet should( not)* show "([^"]*)" on "([^"]*)" for "([^"]*)"$/, async function (negated, hours, day, project) {
  const table = await timesheetTable(this, false);
  const column = await dayColumn(this, table, day);
  const read = async () => {
    const rows = await h.readRows(table);
    const row = rows.find((r) => r.text.includes(project));
    return row ? row.values[column] : null;
  };
  await h.eventually(this, read, (value) => (value === hours) === !negated, {
    message: negated ? `The timesheet shows "${hours}" on ${day} for "${project}", but it should not.` : `The timesheet does not show "${hours}" on ${day} for "${project}".`,
    found: (value) => (value === null ? `no row of the project "${project}"` : `it shows "${value}"`),
    hint: 'save the timesheet first: When I press "Save"',
  });
});

/**
 * Open the timesheet of an employee from the "Employee Timesheets" page (a supervisor's or an administrator's): the
 * employee is picked in its "Employee Name" box, then "View" is pressed.
 *
 * Example #1: When I open the timesheet of "Emma Employee"
 * Example #2: And we open the timesheet of "Emma Employee"
 * Example #3: When open the timesheet of "Emma Employee"
 * Example #4: When I open the timesheet of "Lina Hart"
 * Example #5: Given I open the timesheet of "Emma Employee"
 */
When(/^(?:I |we )*open the timesheet of "([^"]*)"$/, async function (name) {
  await h.openPage(this, '/time/viewEmployeeTimesheet');
  await h.chooseInField(this, 'Employee Name', name, name.split(' ')[0], 'Select Employee');
  const region = await h.scope(this, 'Select Employee');
  await h.pressIn(this, region, 'View', 'in the "Select Employee" section');
  await timesheetTable(this, false);
});

/**
 * The status a record page shows ("Status: Submitted" on a timesheet, "Status: Shortlisted" on a candidate).
 *
 * Example #1: Then the page should show the status "Submitted"
 * Example #2: Then the page should show the status "Approved"
 * Example #3: And the page should show the status "Application Initiated"
 * Example #4: Then the page should not show the status "Approved"
 * Example #5: Then page should show the status "Shortlisted"
 */
Then(/^(?:the )*page should( not)* show the status "([^"]*)"$/, async function (negated, status) {
  const lines = this.page.getByText(/^\s*Status:\s*/);
  const read = async () => (await h.visibleTexts(lines)).map((t) => h.clean(t.replace(/^\s*Status:\s*/, '')));
  await h.eventually(this, read, (shown) => shown.includes(status) === !negated, {
    message: negated ? `The page shows the status "${status}", but it should not.` : `The page does not show the status "${status}".`,
    found: (shown) => (shown.length ? `the status ${h.quoted(shown)}` : 'no "Status:" line on the page'),
    hint: 'the status changes after an action of the page; check the notice of that action.',
  });
});
