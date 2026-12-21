/**
 * @file Signing in and out, who is signed in, the main menu and the menu at the top of a module's pages.
 */
const { Before, When, Then } = require('@cucumber/cucumber');
const { resolveUser } = require('webship-js/tests/step-definitions/webship');
const h = require('./hr-helpers');

// webship-js fills the selector registry in its own Before hook, which is registered first: the preset's names are
// added after it, so the project's own names win.
Before(function () {
  h.mergeSelectorPreset(this);
});

/**
 * Fills the sign-in form and presses its button.
 *
 * @param {object} world - The cucumber World.
 * @param {string} username - The username.
 * @param {string} password - The password.
 */
async function submitSignIn(world, username, password) {
  // A new sign-in starts from no session: the sign-in page sends a signed-in browser to its dashboard.
  await world.context.clearCookies();
  await h.openPage(world, '/auth/login');
  const form = world.page.locator('form').filter({ has: world.page.getByPlaceholder('Password', { exact: true }) });
  await h.fillLocator(world.page, form.getByPlaceholder('Username', { exact: true }), username, 'Username');
  await h.fillLocator(world.page, form.getByPlaceholder('Password', { exact: true }), password, 'Password');
  await h.clickLocator(world.page, form.getByRole('button', { name: 'Login', exact: true }), 'Login', { world });
}

/** Waits for the user menu (signed in) or the sign-in refusal, whichever shows first. */
async function signInOutcome(world) {
  const menu = world.page.locator(h.sel(world, 'hr user name'));
  const alert = world.page.locator(h.sel(world, 'hr alert'));
  const fieldError = world.page.locator(h.sel(world, 'hr field error'));
  try {
    await menu.or(alert).or(fieldError).first().waitFor({ state: 'visible', timeout: h.waitBudget(world, 'page') });
  } catch (e) {
    if (!h.isTimeout(e)) throw e;
    return { signedIn: false, refusal: null };
  }
  if (await menu.count()) return { signedIn: true, name: await h.signedInName(world) };
  const texts = await h.visibleTexts(alert.or(fieldError));
  return { signedIn: false, refusal: texts.join('; ') };
}

/**
 * Sign in through the sign-in form as an account of worldParameters.users, by its handle, and prove the session from
 * the user menu: it shows the employee the account belongs to (the account's `name`, when given).
 *
 * Example #1: Given I log in as "administrator"
 * Example #2: When I log in as "employee"
 * Example #3: And we log in as "supervisor"
 * Example #4: Given log in as "employee"
 * Example #5: When I log in as "administrator"
 */
When(/^(?:I |we )*log in as "([^"]*)"$/, async function (handle) {
  const user = resolveUser(this, handle);
  await submitSignIn(this, user.username, user.password);
  const outcome = await signInOutcome(this);
  if (!outcome.signedIn) {
    throw h.failure(this.page, `The sign-in as "${handle}" did not open a session.`, {
      found: outcome.refusal ? `the form says "${outcome.refusal}"` : 'neither the user menu nor a refusal',
      hint: 'check the username and the password of the account in worldParameters.users, and that the build of the site made it (ACCOUNTS_ONLY=1 .github/scripts/build-ddev-site.sh makes the accounts again).',
    });
  }
  if (user.name && h.clean(user.name) !== h.clean(outcome.name)) {
    throw h.failure(this.page, `The sign-in as "${handle}" opened the session of "${outcome.name}", not of "${user.name}".`, {
      hint: `set the name of the account "${handle}" in worldParameters.users to the employee it belongs to.`,
    });
  }
});

/**
 * Try to sign in with a username and a password a scenario gives (for the refusals): the step only fills and sends
 * the form; the next step says what the page should show.
 *
 * Example #1: When I try to log in with the username "employee" and the password "wrong-password"
 * Example #2: When I try to log in with the username "nobody" and the password "Not-the-password-1"
 * Example #3: And we try to log in with the username "" and the password ""
 * Example #4: When try to log in with the username "supervisor" and the password "not-it"
 * Example #5: When I try to log in with the username "administrator" and the password "123"
 */
When(/^(?:I |we )*try to log in with the username "([^"]*)" and the password "([^"]*)"$/, async function (username, password) {
  await submitSignIn(this, username, password);
});

/**
 * The sign-in form refused the sign-in with a message: the alert above the form ("Invalid credentials"), or the
 * message under a field ("Required").
 *
 * Example #1: Then the sign-in should be refused with "Invalid credentials"
 * Example #2: Then the sign-in should be refused with "Required"
 * Example #3: And the sign-in should be refused with "Invalid credentials"
 * Example #4: Then sign-in should be refused with "Invalid credentials"
 * Example #5: Then the sign-in should be refused with "Account disabled"
 */
Then(/^(?:the )*sign-in should be refused with "([^"]*)"$/, async function (message) {
  const outcome = await signInOutcome(this);
  if (outcome.signedIn) {
    throw h.failure(this.page, `The sign-in was not refused: the session of "${outcome.name}" is open.`, {
      hint: 'check the username and the password the scenario gives; a refusal needs a wrong one.',
    });
  }
  if (!outcome.refusal || !outcome.refusal.includes(message)) {
    throw h.failure(this.page, `The sign-in form does not say "${message}".`, {
      found: outcome.refusal ? `it says "${outcome.refusal}"` : 'no message at all',
      hint: 'use the message as the form shows it, letter case included.',
    });
  }
});

/**
 * Sign out through the user menu, then prove the session ended: the sign-in form shows.
 *
 * Example #1: When I log out
 * Example #2: And we log out
 * Example #3: When log out
 * Example #4: Then I log out
 * Example #5: And I log out
 */
When(/^(?:I |we )*log out$/, async function () {
  const page = this.page;
  const tab = page.locator(h.sel(this, 'hr user menu'));
  try {
    await tab.first().waitFor({ state: 'visible', timeout: h.waitBudget(this, 'lookup') });
  } catch (e) {
    if (!h.isTimeout(e)) throw e;
    throw h.failure(page, 'There is no user menu to sign out from: nobody is signed in on this page.', {
      hint: 'sign in first: Given I log in as "employee"',
    });
  }
  await h.clickLocator(page, tab, 'the user menu', { world: this });
  await h.clickLocator(page, page.getByRole('menuitem', { name: 'Logout', exact: true }), 'Logout', { world: this });
  try {
    await page.getByRole('button', { name: 'Login', exact: true }).waitFor({ state: 'visible', timeout: h.waitBudget(this, 'page') });
  } catch (e) {
    if (!h.isTimeout(e)) throw e;
    throw h.failure(page, 'The session did not end: the sign-in form did not show after "Logout".', {
      hint: 'check that the user menu offers "Logout".',
    });
  }
});

/**
 * Who is signed in: the user menu shows the employee of an account of worldParameters.users (by its handle), or
 * nobody is signed in at all.
 *
 * Example #1: Then I should be logged in as "employee"
 * Example #2: Then I should not be logged in as "administrator"
 * Example #3: And we should be logged in as "supervisor"
 * Example #4: Then I should not be logged in
 * Example #5: Then I should be logged in
 */
Then(/^(?:I |we )*should( not)* be logged in(?: as "([^"]*)")?$/, async function (negated, handle) {
  const user = handle ? resolveUser(this, handle) : null;
  const wanted = user ? h.clean(user.name || '') : null;
  const page = this.page;
  const menu = page.locator(h.sel(this, 'hr user name'));
  const login = page.getByRole('button', { name: 'Login', exact: true });
  try {
    await menu.or(login).first().waitFor({ state: 'visible', timeout: h.waitBudget(this, 'page') });
  } catch (e) {
    if (!h.isTimeout(e)) throw e;
  }
  const name = await h.signedInName(this);
  const matches = name !== null && (!wanted || name === wanted);
  if (!negated && !matches) {
    throw h.failure(page, wanted ? `The session is not that of "${handle}" (${wanted}).` : 'Nobody is signed in.', {
      found: name ? `the user menu shows "${name}"` : 'the sign-in form, no user menu',
      hint: `sign in first: Given I log in as "${handle || 'employee'}"`,
    });
  }
  if (negated && matches) {
    throw h.failure(page, wanted ? `The session of "${handle}" (${wanted}) is open, but it should not be.` : `The session of "${name}" is open, but nobody should be signed in.`, {
      hint: 'sign out first: When I log out',
    });
  }
});

/**
 * Open a page through the menus a person uses: a module of the main menu, then an item of the menu at the top of its
 * pages, then (for an item that opens a list of its own) an item of that list.
 *
 * Example #1: When I open the menu "PIM" > "Employee List"
 * Example #2: When I open the menu "Leave" > "Apply"
 * Example #3: And we open the menu "Leave" > "Entitlements" > "My Entitlements"
 * Example #4: When I open the menu "Directory"
 * Example #5: When I open the menu "Time" > "Timesheets" > "My Timesheets"
 */
When(/^(?:I |we )*open the menu "([^"]*)"(?: > "([^"]*)")?(?: > "([^"]*)")?$/, async function (module, item, subItem) {
  const page = this.page;
  const side = page.locator(h.sel(this, 'hr main menu'));
  const link = side.getByRole('link', { name: module, exact: true });
  try {
    await link.waitFor({ state: 'visible', timeout: h.waitBudget(this, 'page') });
  } catch (e) {
    if (!h.isTimeout(e)) throw e;
    const offered = await h.visibleTexts(side.getByRole('link'));
    throw h.failure(page, `The main menu offers no "${module}".`, {
      found: offered.length ? `the main menu ${h.quoted(offered)}` : 'no main menu: nobody is signed in',
      hint: offered.length ? 'name a module as the main menu shows it; an account sees the modules of its role only.' : 'sign in first: Given I log in as "administrator"',
    });
  }
  await h.clickLocator(page, link, module, { world: this });
  if (!item) return;
  const top = page.locator(h.sel(this, 'hr top menu'));
  const entry = top.locator(h.sel(this, 'hr top menu item')).filter({ hasText: h.wholeText(item) });
  try {
    await entry.first().waitFor({ state: 'visible', timeout: h.waitBudget(this, 'page') });
  } catch (e) {
    if (!h.isTimeout(e)) throw e;
    throw h.failure(page, `The "${module}" pages offer no "${item}" in their top menu.`, {
      found: `the top menu ${h.quoted(await h.visibleTexts(top.locator(h.sel(this, 'hr top menu item'))))}`,
      hint: 'name an item as the menu at the top of the page shows it.',
    });
  }
  await h.clickLocator(page, entry, item, { world: this });
  if (!subItem) return;
  const child = top.getByRole('menuitem', { name: subItem, exact: true });
  try {
    await child.waitFor({ state: 'visible', timeout: h.waitBudget(this, 'lookup') });
  } catch (e) {
    if (!h.isTimeout(e)) throw e;
    throw h.failure(page, `"${item}" offers no "${subItem}".`, {
      found: `the items ${h.quoted(await h.visibleTexts(top.getByRole('menuitem')))}`,
      hint: `name an item of the "${item}" list as it shows it.`,
    });
  }
  await h.clickLocator(page, child, subItem, { world: this });
});

/**
 * The main menu offers a module, or does not (an account sees the modules of its role only).
 *
 * Example #1: Then the main menu should offer "Admin"
 * Example #2: Then the main menu should not offer "Admin"
 * Example #3: And the main menu should offer "Leave"
 * Example #4: Then main menu should not offer "Recruitment"
 * Example #5: And the main menu should offer "Directory"
 */
Then(/^(?:the )*main menu should( not)* offer "([^"]*)"$/, async function (negated, module) {
  const page = this.page;
  const side = page.locator(h.sel(this, 'hr main menu'));
  const links = side.getByRole('link');
  try {
    await links.first().waitFor({ state: 'visible', timeout: h.waitBudget(this, 'page') });
  } catch (e) {
    if (!h.isTimeout(e)) throw e;
    throw h.failure(page, 'There is no main menu on the page.', { hint: 'sign in first: Given I log in as "employee"' });
  }
  const offered = await h.visibleTexts(links);
  const has = offered.includes(module);
  if (has === !negated) return;
  throw h.failure(page, negated ? `The main menu offers "${module}", but it should not.` : `The main menu offers no "${module}".`, {
    found: `the main menu ${h.quoted(offered)}`,
    hint: 'an account sees the modules of its role only; check the account the scenario signs in as.',
  });
});

/**
 * The page is the one a heading names ("Apply Leave", "Personal Details", "My Timesheet"): its title, at the top of
 * the page or of its main card.
 *
 * Example #1: Then I should see the page "Apply Leave"
 * Example #2: Then I should see the page "Personal Details"
 * Example #3: And we should see the page "Employee Information"
 * Example #4: Then I should not see the page "Add Employee"
 * Example #5: Then I should see the page "My Timesheet"
 */
Then(/^(?:I |we )*should( not)* see the page "([^"]*)"$/, async function (negated, title) {
  const page = this.page;
  const heading = page.getByRole('heading', { name: h.wholeText(title) });
  try {
    await heading.first().waitFor({ state: negated ? 'hidden' : 'visible', timeout: h.waitBudget(this, 'page') });
  } catch (e) {
    if (!h.isTimeout(e)) throw e;
    throw h.failure(page, negated ? `The page is still the "${title}" page.` : `The page is not the "${title}" page.`, {
      found: `the headings ${h.quoted(await h.visibleTexts(page.getByRole('heading')))}`,
      hint: 'name the page by its title as it shows it, letter case included.',
    });
  }
});
