/**
 * @file The lists: rows read by their column headers, the count of records, a button of a row, a row deleted, and
 * the searches of the employee list and the directory.
 */
const { When, Then } = require('@cucumber/cucumber');
const h = require('./hr-helpers');

/**
 * The list of the page (or of one section of it) has a row with these cells, read by their column headers, white
 * space collapsed: a header row of column names, then one row of cells per row looked for; "should not" waits until
 * no row has them. The list is read again until it shows them, so a list
 * that loads after a search is waited for.
 *
 * Example #1: Then the list should have a row with:
 * Example #2: Then the list should not have a row with:
 * Example #3: And the list in the "Timesheets Pending Action" section should have a row with:
 * Example #4: Then the list in the "Actions Performed on the Timesheet" section should have a row with:
 * Example #5: Then list should have a row with:
 */
Then(/^(?:the )*list(?: in the "([^"]*)" section)? should( not)* have a row with:$/, async function (section, negated, table) {
  // A header row of column names, then the rows to look for: each of them must be in the list (or none, for "not").
  const wanted = table.hashes();
  const holds = (rows) => (negated
    ? wanted.every((cells) => !rows.some((r) => h.rowHas(r, cells)))
    : wanted.every((cells) => rows.some((r) => h.rowHas(r, cells))));
  await h.eventually(this, () => h.listRows(this, section), holds, {
    message: negated ? 'The list has a row with those cells, but it should not.' : 'The list has no row with those cells.',
    found: (rows) => (rows.length ? `the rows ${h.quoted(rows.map((r) => h.excerpt(r.text, 90)))}; the columns ${h.quoted(Object.keys(rows[0].cells).filter((k) => k && !/^\d+$/.test(k)))}` : 'an empty list'),
    hint: 'name the cells by their column headers, as the list shows them; search the list first if it holds many rows.',
  });
});

/**
 * The count the list shows above its rows: "(N) Records Found".
 *
 * Example #1: Then the list should count 1 record
 * Example #2: Then the list should count 6 records
 * Example #3: And the list should count 0 records
 * Example #4: Then list should count 3 records
 * Example #5: Then the list should not count 0 records
 */
Then(/^(?:the )*list should( not)* count (\d+) records?$/, async function (negated, count) {
  const wanted = Number(count);
  await h.eventually(this, () => h.recordsFound(this), (n) => (n !== null && n === wanted) === !negated, {
    message: negated ? `The list counts ${wanted} records, but it should not.` : `The list does not count ${wanted} records.`,
    found: (n) => (n === null ? 'no "Records Found" line on the page' : `it says (${n}) Records Found`),
    hint: 'the count is the line above the list; search the list first: When I press "Search"',
  });
});

/**
 * Press a button of the row of the list that holds a text (a name, a date) and that button: "Approve", "Reject",
 * "Cancel", "View".
 *
 * Example #1: When I press "Approve" in the row "Emma Employee"
 * Example #2: When I press "Cancel" in the row "Webship Annual"
 * Example #3: And we press "View" in the row "Emma Employee"
 * Example #4: When press "Reject" in the row "Emma Employee"
 * Example #5: When I press "View Details" in the row "Webship Test Nora Quill"
 */
When(/^(?:I |we )*press "([^"]*)" in the row "([^"]*)"$/, async function (button, text) {
  const row = await h.listRow(this, text, undefined, button);
  await row.hover();
  await h.pressIn(this, row, button, `in the row "${text}"`);
});

/**
 * Delete the row of the list that holds a text with its delete button, then confirm the "Are you Sure?" dialog; the
 * step waits until the row is gone.
 *
 * Example #1: When I delete the row "Webship Test Nora Quill"
 * Example #2: When I delete the row "Webship Test Kai Rivers"
 * Example #3: And we delete the row "Webship Test Nora Quill"
 * Example #4: When delete the row "Webship Test Candidate"
 * Example #5: When I delete the row "Webship Test Kai Rivers"
 */
When(/^(?:I |we )*delete the row "([^"]*)"$/, async function (text) {
  const row = await h.listRow(this, text);
  await row.hover();
  const button = row.locator(h.sel(this, 'hr row delete'));
  try {
    await button.first().waitFor({ state: 'visible', timeout: h.waitBudget(this, 'lookup') });
  } catch (e) {
    if (!h.isTimeout(e)) throw e;
    throw h.failure(this.page, `The row "${text}" has no delete button.`, {
      found: `the row "${h.excerpt(await row.innerText(), 90)}"`,
      hint: 'the account may not delete in this list; sign in as one that may: Given I log in as "administrator"',
    });
  }
  await h.clickLocator(this.page, button, `the delete button of the row "${text}"`, { world: this });
  await h.confirmDeletion(this);
  const tables = await h.tableOf(this);
  try {
    await tables.locator(h.sel(this, 'hr row')).filter({ hasText: text }).first().waitFor({ state: 'detached', timeout: h.waitBudget(this, 'step') });
  } catch (e) {
    if (!h.isTimeout(e)) throw e;
    throw h.failure(this.page, `The row "${text}" is still in the list after its deletion was confirmed.`, {
      found: `the notices ${h.quoted(await h.notices(this))}`,
      hint: 'a record that others depend on may not be deleted; check the notice.',
    });
  }
});

/**
 * Open the record of a row of the list: its edit button when it has one, else the row itself (a row of the employee
 * list opens the employee).
 *
 * Example #1: When I open the row "Webship Test Nora Quill"
 * Example #2: When I open the row "Lina Hart"
 * Example #3: And we open the row "Webship Test Kai Rivers"
 * Example #4: When open the row "Emma Employee"
 * Example #5: When I open the row "supervisor"
 */
When(/^(?:I |we )*open the row "([^"]*)"$/, async function (text) {
  const row = await h.listRow(this, text);
  await row.hover();
  const edit = row.locator(h.sel(this, 'hr row edit'));
  const opened = await h.ifShown(edit, this, (button) => h.clickLocator(this.page, button, `the edit button of the row "${text}"`, { world: this }));
  if (!opened) {
    await h.clickLocator(this.page, row.getByRole('cell').filter({ hasText: text }).first(), `the row "${text}"`, { world: this });
  }
});

/**
 * Search the employee list for an employee name (or a part of it): the name is typed into the "Employee Name" box,
 * then "Search" is pressed; the list shows the employees whose name holds it.
 *
 * Example #1: When I search the employee list for "Lina Hart"
 * Example #2: When I search the employee list for "Webship Test"
 * Example #3: And we search the employee list for "Emma"
 * Example #4: When search the employee list for "Omar Haddad"
 * Example #5: When I search the employee list for "Nobody Here"
 */
When(/^(?:I |we )*search the employee list for "([^"]*)"$/, async function (name) {
  await h.openPage(this, '/pim/viewEmployeeList');
  const field = await h.findField(this, 'Employee Name');
  // The box offers names while it is typed into; a search by a part of a name does not pick one.
  await h.typeLocator(this.page, field.input, name, { world: this, name: 'Employee Name', leave: null });
  await h.pressIn(this, this.page.locator('form'), 'Search', 'in the search form');
  await this.smartSettle();
});

/**
 * Search the directory for an employee: the name is typed into its "Employee Name" box and the name it offers is
 * picked, then "Search" is pressed.
 *
 * Example #1: When I search the directory for "Emma Employee"
 * Example #2: When I search the directory for "Lina Hart"
 * Example #3: And we search the directory for "Sam Supervisor"
 * Example #4: When search the directory for "Omar Haddad"
 * Example #5: When I search the directory for "Noor Saleh"
 */
When(/^(?:I |we )*search the directory for "([^"]*)"$/, async function (name) {
  await h.openPage(this, '/directory/viewDirectory');
  await h.chooseInField(this, 'Employee Name', name, name.split(' ')[0]);
  await h.pressIn(this, this.page.locator('form'), 'Search', 'in the search form');
  await this.smartSettle();
});

/**
 * The directory shows the card of an employee, or does not; the cards are read until they show it.
 *
 * Example #1: Then the directory should show "Emma Employee"
 * Example #2: Then the directory should not show "Lina Hart"
 * Example #3: And the directory should show "Sam Supervisor"
 * Example #4: Then directory should show "Ada Lovegood"
 * Example #5: Then the directory should not show "Webship Test Nora Quill"
 */
Then(/^(?:the )*directory should( not)* show "([^"]*)"$/, async function (negated, name) {
  const names = this.page.locator(h.sel(this, 'hr directory card name'));
  await h.eventually(this, () => h.visibleTexts(names), (shown) => shown.includes(h.clean(name)) === !negated, {
    message: negated ? `The directory shows "${name}", but it should not.` : `The directory does not show "${name}".`,
    found: (shown) => (shown.length ? `the cards ${h.quoted(shown)}` : 'no card'),
    hint: 'open the directory first: When I open the menu "Directory"',
  });
});
