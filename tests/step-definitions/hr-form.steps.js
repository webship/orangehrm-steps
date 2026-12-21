/**
 * @file The forms: fields found by their label, lists and type-ahead boxes picked from, options checked, field
 * errors, the notices after an action and the buttons of a section.
 */
const { When, Then } = require('@cucumber/cucumber');
const { setChecked } = require('webship-js/tests/step-definitions/webship');
const h = require('./hr-helpers');

/**
 * Type a text into the field of a label (or of a placeholder), the way a person reads the form; a date box is typed
 * into and left, so it takes the date. "In the ... section" picks the field of one section of a page with several.
 *
 * Example #1: When I enter "0042" in the "Employee Id" field
 * Example #2: When I enter "[relative:+7 days#YYYY-MM-DD]" in the "From Date" field
 * Example #3: And I enter "nora.quill@example.com" in the "Email" field
 * Example #4: When we enter "DL-1234" in the "Driver's License Number" field in the "Personal Details" section
 * Example #5: And enter "" in the "Comments" field
 */
When(/^(?:I |we )*enter "([^"]*)" in the "([^"]*)" field(?: in the "([^"]*)" section)?$/, async function (value, label, section) {
  await h.enterInField(this, label, value, section);
});

/**
 * Choose an option of a field: a list of the application's own opens and its option is picked; a type-ahead box is
 * typed into (the option itself, or the first letters given "by typing") and the option it offers is picked.
 *
 * Example #1: When I choose "Webship Annual" in the "Leave Type" field
 * Example #2: When I choose "Emma Employee" in the "Employee Name" field by typing "Emma"
 * Example #3: And we choose "Junior Developer" in the "Vacancy" field
 * Example #4: When I choose "Single" in the "Marital Status" field in the "Personal Details" section
 * Example #5: And choose "ESS" in the "User Role" field
 */
When(/^(?:I |we )*choose "([^"]*)" in the "([^"]*)" field(?: by typing "([^"]*)")?(?: in the "([^"]*)" section)?$/, async function (option, label, typed, section) {
  await h.chooseInField(this, label, option, typed, section);
});

/**
 * What a field shows: the text of a box, the chosen option of a list, the checked option of a set of options.
 *
 * Example #1: Then the "Employee Id" field should show "0042"
 * Example #2: Then the "Marital Status" field should show "Single"
 * Example #3: And the "Gender" field should show "Female"
 * Example #4: Then the "First Name" field should not show "Nora"
 * Example #5: Then the "Driver's License Number" field should show "DL-1234" in the "Personal Details" section
 */
Then(/^(?:the )*"([^"]*)" field should( not)* show "([^"]*)"(?: in the "([^"]*)" section)?$/, async function (label, negated, wanted, section) {
  const field = await h.findField(this, label, section);
  await h.eventually(this, () => h.fieldValue(this, field), (value) => (value === h.clean(wanted)) === !negated, {
    message: negated ? `The "${label}" field shows "${wanted}", but it should not.` : `The "${label}" field does not show "${wanted}".`,
    found: (value) => `it shows "${value}"`,
    hint: 'a page that loads its record fills its fields a moment after it shows; check the record the scenario opened.',
  });
});

/**
 * Check or uncheck an option the way a person does, by the text next to it: a radio option ("Female"), a check box
 * ("Consent to keep data", "Create Login Details"); a switch the application draws over the box is clicked.
 *
 * Example #1: When I check the "Female" option
 * Example #2: When I check the "Consent to keep data" option
 * Example #3: And we uncheck the "Create Login Details" option
 * Example #4: When check the "Male" option
 * Example #5: When I uncheck the "Consent to keep data" option
 */
When(/^(?:I |we )*(check|uncheck) the "([^"]*)" option$/, async function (action, label) {
  const page = this.page;
  const byLabel = page.getByLabel(label, { exact: true });
  const byRole = page.getByRole('radio', { name: label, exact: true }).or(page.getByRole('checkbox', { name: label, exact: true }));
  const group = page.locator(h.sel(this, 'hr field group')).filter({ has: page.locator(h.sel(this, 'hr field label')).filter({ hasText: h.wholeLabel(label) }) })
    .locator('input[type="checkbox"], input[type="radio"]');
  const target = byRole.or(byLabel).or(group);
  try {
    await target.first().waitFor({ state: 'attached', timeout: h.waitBudget(this, 'lookup') });
  } catch (e) {
    if (!h.isTimeout(e)) throw e;
    throw h.failure(page, `There is no option "${label}" to ${action}.`, {
      found: `the fields ${h.quoted(await h.fieldNames(this, page))}`,
      hint: 'name an option by the text next to it, as the form shows it.',
    });
  }
  await setChecked(target.first(), action === 'check', { timeout: h.waitBudget(this, 'lookup') });
});

/**
 * The message under a field: the error the form shows ("Required", "Already exists"), or no error at all.
 *
 * Example #1: Then the "First Name" field should show the error "Required"
 * Example #2: Then the "Email" field should show the error "Expected format: admin@example.com"
 * Example #3: And the "Employee Id" field should show the error "Employee Id already exists"
 * Example #4: Then the "First Name" field should not show the error "Required"
 * Example #5: Then the "To Date" field should show the error "To date should be after from date"
 */
Then(/^(?:the )*"([^"]*)" field should( not)* show the error "([^"]*)"$/, async function (label, negated, message) {
  const field = await h.findField(this, label);
  const errors = field.group.locator(h.sel(this, 'hr field error'));
  await h.eventually(this, () => h.visibleTexts(errors), (texts) => texts.includes(message) === !negated, {
    message: negated ? `The "${label}" field shows the error "${message}", but it should not.` : `The "${label}" field does not show the error "${message}".`,
    found: (texts) => (texts.length ? `the errors ${h.quoted(texts)}` : 'no error under the field'),
    hint: 'the form shows its errors once it is sent or the field is left; press its button first: When I press "Save"',
  });
});

/**
 * A notice (a toast) shows after an action: "Successfully Saved", "Successfully Updated", "Successfully Deleted",
 * or an error such as "Failed to Submit". It goes after a few seconds, so the step waits for it right after the
 * action; "should not" reads the notices on the page now.
 *
 * Example #1: Then I should see the notice "Successfully Saved"
 * Example #2: Then I should see the notice "Successfully Deleted"
 * Example #3: And we should see the notice "Successfully Updated"
 * Example #4: Then I should not see the notice "Failed to Submit"
 * Example #5: Then should see the notice "Timesheet Approved"
 */
Then(/^(?:I |we )*should( not)* see the notice "([^"]*)"$/, async function (negated, text) {
  await h.assertNotice(this, text, Boolean(negated));
});

/**
 * Press a button of one section of a page (a page with several forms has a "Save" in each), by its text.
 *
 * Example #1: When I press "Save" in the "Personal Details" section
 * Example #2: When I press "Approve" in the "Timesheet Action" section
 * Example #3: And we press "Search" in the "Employee Information" section
 * Example #4: When press "Save" in the "Add Employee" section
 * Example #5: When I press "Reset" in the "Timesheet for Emma Employee" section
 */
When(/^(?:I |we )*press "([^"]*)" in the "([^"]*)" section$/, async function (button, section) {
  const region = await h.scope(this, section);
  await h.pressIn(this, region, button, `in the "${section}" section`);
});

/**
 * Confirm the "Are you Sure?" dialog a delete asks, with its "Yes, Delete" button; the step waits for the dialog
 * to close.
 *
 * Example #1: When I confirm the deletion
 * Example #2: And we confirm the deletion
 * Example #3: When confirm the deletion
 * Example #4: Then I confirm the deletion
 * Example #5: And I confirm the deletion
 */
When(/^(?:I |we )*confirm the deletion$/, async function () {
  await h.confirmDeletion(this);
});
