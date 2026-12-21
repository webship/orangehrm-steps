/**
 * @file The helpers of the HR steps: no step is defined here.
 *
 * Every wait takes its length from webship-js's waitBudget (worldParameters.timeouts, or the WEBSHIP_WAIT_* variables);
 * every fill, press and pick goes through webship-js's own helpers (fillLocator, typeLocator, clickLocator,
 * chooseOption); every failure goes through failure(), so it says what was looked for, what is there, the page and
 * the next step to try.
 *
 * The forms of the application draw their labels next to their fields, not tied to them: a field is found by the
 * label of its field group, then by its placeholder, the way a person reads the form. Its lists (a select of its own,
 * not a native one) and its type-ahead boxes are picked from with chooseOption, never set in the page.
 */
const path = require('path');
const fs = require('fs');
const {
  waitBudget, eventually, clickLocator, typeLocator, chooseOption, readRows, fillLocator, oneVisible, failure,
  isTimeout, excerpt, gotoUrl, resolveUrl, pageTextLocator, ifShown,
} = require('webship-js/tests/step-definitions/webship');

/** The selector preset of this pack: names a project may set to its own selectors in worldParameters.selectors.css. */
const PRESET_FILE = path.join(__dirname, '..', 'selectors', 'hr.json');
const PRESET = JSON.parse(fs.readFileSync(PRESET_FILE, 'utf8'));

/**
 * Adds the preset's names the project has not set itself (the project's own selectors win).
 *
 * @param {object} world - The cucumber World.
 */
function mergeSelectorPreset(world) {
  world.__selectorsCss = world.__selectorsCss || {};
  world.__selectorsXpath = world.__selectorsXpath || {};
  for (const [name, selector] of Object.entries(PRESET.css)) {
    if (!(name in world.__selectorsCss) && !(name in world.__selectorsXpath)) world.__selectorsCss[name] = selector;
  }
}

/**
 * A named selector of the registry, or the preset's.
 *
 * @param {object} world - The cucumber World.
 * @param {string} name - A name of tests/selectors/hr.json, such as "hr notice".
 * @returns {string}
 */
function sel(world, name) {
  const css = world && world.__selectorsCss && world.__selectorsCss[name];
  return (typeof css === 'string' && css.trim()) ? css : PRESET.css[name];
}

/** The settings of this pack (worldParameters.hr). */
function settings(world) {
  return (world.parameters && world.parameters.hr) || {};
}

/**
 * The address of a page of the application: launchUrl, the application's path, then the page's own path.
 *
 * @param {object} world - The cucumber World.
 * @param {string} page - A path such as "/auth/login".
 * @returns {string}
 */
function appUrl(world, page) {
  const appPath = settings(world).appPath !== undefined ? settings(world).appPath : '/web/index.php';
  return resolveUrl(world.parameters.launchUrl, `${appPath}${page}`);
}

/**
 * Opens a page of the application and lets it settle.
 *
 * @param {object} world - The cucumber World.
 * @param {string} page - A path such as "/auth/login".
 */
async function openPage(world, page) {
  await gotoUrl(world.page, appUrl(world, page));
  await world.smartSettle();
}

/** A regular expression that matches a whole text, white space collapsed, with an optional "*" of a required field. */
function wholeLabel(text) {
  const words = String(text).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  return new RegExp(`^\\s*${words}\\s*\\*?\\s*$`);
}

/** A regular expression that matches a whole text, white space collapsed. */
function wholeText(text) {
  const words = String(text).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  return new RegExp(`^\\s*${words}\\s*$`);
}

/** Collapses white space. */
function clean(text) {
  return String(text || '').replace(/\s+/g, ' ').trim();
}

/** Quotes a list of texts for a message: "a", "b", "c". */
function quoted(list) {
  return list.length ? list.map((t) => `"${t}"`).join(', ') : 'none';
}

/**
 * The region a step acts in: the whole page, or the part of it under a heading (a section such as "Personal Details",
 * a form, a card), the smallest box that holds the heading and more.
 *
 * @param {object} world - The cucumber World.
 * @param {string|undefined} section - The heading of the section, or nothing for the page.
 * @returns {Promise<import('playwright').Locator|import('playwright').Page>}
 */
async function scope(world, section) {
  const page = world.page;
  if (!section) return page;
  const heading = page.getByRole('heading', { name: wholeText(section) });
  try {
    await heading.first().waitFor({ state: 'visible', timeout: waitBudget(world, 'lookup') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(page, `There is no section "${section}" on the page.`, {
      found: `the headings ${quoted(await visibleTexts(page.getByRole('heading')))}`,
      hint: 'name a section by its heading, as the page shows it.',
    });
  }
  // The nearest box around the heading that holds more than the heading itself.
  return heading.first().locator('xpath=ancestor::*[count(.//input|.//textarea|.//button|.//*[@role="table"]|.//table) > 0][1]');
}

/** The texts of the visible matches of a locator, white space collapsed. */
async function visibleTexts(locator) {
  const texts = await locator.evaluateAll((els) => els
    .filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden')
    .map((e) => (e.innerText || e.textContent || e.getAttribute('placeholder') || '').replace(/\s+/g, ' ').trim())
    .filter(Boolean));
  return [...new Set(texts)];
}

/** The labels and placeholders of the visible fields of a region, for a failure that lists them. */
async function fieldNames(world, region) {
  const labels = await visibleTexts(region.locator(sel(world, 'hr field label')));
  const placeholders = await region.locator('input[placeholder], textarea[placeholder]').evaluateAll((els) => els
    .filter((e) => e.getClientRects().length > 0).map((e) => e.getAttribute('placeholder')));
  return [...new Set([...labels.map((l) => l.replace(/\s*\*$/, '')), ...placeholders])];
}

/**
 * A field the way a person finds it: the field group whose label is that text, else the field whose placeholder is.
 * Its kind tells how to fill it: "select" (a list of the application's own), "autocomplete" (a type-ahead box),
 * "textarea", "input" (text, date, number), "radio" or "checkbox".
 *
 * @param {object} world - The cucumber World.
 * @param {string} label - The label or the placeholder of the field.
 * @param {string} [section] - The heading of the section the field is in.
 * @returns {Promise<{kind: string, group: import('playwright').Locator, input: import('playwright').Locator}>}
 */
async function findField(world, label, section) {
  const page = world.page;
  const region = await scope(world, section);
  const groups = region.locator(sel(world, 'hr field group'))
    .filter({ has: page.locator(sel(world, 'hr field label')).filter({ hasText: wholeLabel(label) }) });
  const byPlaceholder = region.getByPlaceholder(label, { exact: true });
  const either = groups.or(byPlaceholder);
  try {
    await either.first().waitFor({ state: 'visible', timeout: waitBudget(world, 'lookup') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(page, `There is no field "${label}"${section ? ` in the "${section}" section` : ''}.`, {
      found: `the fields ${quoted(await fieldNames(world, region))}`,
      hint: 'name a field by its label or its placeholder, as the form shows it, letter case included.',
    });
  }
  if (await groups.count()) {
    const group = await oneVisible(groups);
    const kind = await group.evaluate((g) => {
      if (g.querySelector('.oxd-select-text')) return 'select';
      if (g.querySelector('.oxd-autocomplete-text-input')) return 'autocomplete';
      if (g.querySelector('textarea')) return 'textarea';
      if (g.querySelector('input[type="radio"]')) return 'radio';
      if (g.querySelector('input[type="checkbox"]')) return 'checkbox';
      return 'input';
    });
    const inputs = {
      select: sel(world, 'hr select'),
      autocomplete: sel(world, 'hr autocomplete'),
      textarea: 'textarea',
      radio: 'input[type="radio"]',
      checkbox: 'input[type="checkbox"]',
      input: 'input',
    };
    return { kind, group, input: group.locator(inputs[kind]).first() };
  }
  const input = await oneVisible(byPlaceholder);
  const kind = await input.evaluate((el) => (el.closest('.oxd-autocomplete-text-input') ? 'autocomplete' : (el.tagName === 'TEXTAREA' ? 'textarea' : 'input')));
  return { kind, group: input.locator('xpath=ancestor::*[contains(concat(" ", normalize-space(@class), " "), " oxd-input-group ")][1]'), input };
}

/**
 * Enters a text into a field: fillLocator for a text box, typeLocator for a date (the date box formats what it is
 * given when it is left), chooseOption for a type-ahead box.
 *
 * @param {object} world - The cucumber World.
 * @param {string} label - The field.
 * @param {string} value - The text.
 * @param {string} [section] - The heading of the section.
 */
async function enterInField(world, label, value, section) {
  const field = await findField(world, label, section);
  if (field.kind === 'select' || field.kind === 'radio' || field.kind === 'checkbox') {
    throw failure(world.page, `The field "${label}" is a ${field.kind === 'select' ? 'list to choose from' : field.kind}, not a box to type in.`, {
      hint: field.kind === 'select'
        ? `choose its option: When I choose "${value}" in the "${label}" field`
        : `check it: When I check the "${label}" option`,
    });
  }
  const isDate = await field.group.locator('.oxd-date-input').count();
  if (isDate) {
    await typeLocator(world.page, field.input, value, { world, name: label, leave: 'Tab' });
    return;
  }
  await fillLocator(world.page, field.input, value, label);
}

/**
 * Chooses an option of a field: opens a list and picks the option, or types into a type-ahead box (the option itself,
 * or the first letters given) and picks the option it offers.
 *
 * @param {object} world - The cucumber World.
 * @param {string} label - The field.
 * @param {string} option - The option, as the list shows it.
 * @param {string} [typed] - The letters to type into a type-ahead box (default: the option).
 * @param {string} [section] - The heading of the section.
 */
async function chooseInField(world, label, option, typed, section) {
  const field = await findField(world, label, section);
  if (field.kind === 'select') {
    await chooseOption(world.page, field.input, option, {
      world, name: label, type: null, listbox: field.group.getByRole('listbox'),
      hint: `use the text of an option as the "${label}" list shows it, letter case included.`,
    });
    return;
  }
  if (field.kind === 'autocomplete') {
    const text = typed || option;
    await chooseOption(world.page, field.input, option, {
      world, name: label, type: text, listbox: field.group.getByRole('listbox'),
      // The box shows the chosen name after the pick; while typed, what was typed.
      expect: false,
      hint: `type letters the option starts with: When I choose "${option}" in the "${label}" field by typing "${text.split(' ')[0]}"`,
    });
    return;
  }
  throw failure(world.page, `The field "${label}" offers no options: it is a box to type in.`, {
    hint: `type into it: When I enter "${option}" in the "${label}" field`,
  });
}

/**
 * What a field shows: the chosen option of a list, the text of a box.
 *
 * @param {object} world - The cucumber World.
 * @param {{kind: string, group: object, input: object}} field - A field of findField.
 * @returns {Promise<string>}
 */
async function fieldValue(world, field) {
  if (field.kind === 'select') return clean(await field.group.locator(sel(world, 'hr select value')).first().innerText());
  if (field.kind === 'radio') {
    return clean(await field.group.locator('input[type="radio"]:checked').evaluateAll((els) => els
      .map((e) => (e.closest('label') ? e.closest('label').innerText : e.value)).join(', ')));
  }
  return clean(await field.input.inputValue());
}

/** The visible notices (toasts) of the page now, white space collapsed. */
async function notices(world) {
  return visibleTexts(world.page.locator(sel(world, 'hr notice')));
}

/**
 * Waits for a notice (a toast) with a text. A toast goes after a few seconds, so it is waited for as soon as the step
 * starts; the failure names the notices seen while waiting.
 *
 * @param {object} world - The cucumber World.
 * @param {string} text - A text the notice holds, such as "Successfully Saved".
 * @param {boolean} negated - The notice must not show.
 */
async function assertNotice(world, text, negated) {
  const page = world.page;
  const toast = page.locator(sel(world, 'hr notice')).filter({ hasText: text });
  if (negated) {
    const shown = await notices(world);
    if (shown.some((t) => t.includes(text))) {
      throw failure(page, `A notice "${text}" shows, but it should not.`, {
        found: `the notices ${quoted(shown)}`,
        hint: 'the step reads the notices on the page now; check the action before it.',
      });
    }
    return;
  }
  const seen = new Set();
  await eventually(world, async () => {
    for (const t of await notices(world)) seen.add(t);
    return toast.count();
  }, (n) => n > 0, {
    message: `No notice "${text}" showed.`,
    found: () => (seen.size ? `the notices ${quoted([...seen])}` : 'no notice at all'),
    hint: 'a notice shows for a few seconds after an action; check the action before it and the text of the notice, letter case included.',
  });
}

/** The tables of a region (the whole page, or a section). */
async function tableOf(world, name) {
  const region = await scope(world, name);
  return region.locator(sel(world, 'hr table')).filter({ visible: true });
}

/**
 * Reads the rows of the one list of a region, waiting for the list to be drawn.
 *
 * @param {object} world - The cucumber World.
 * @param {string} [name] - The heading of the section the list is in.
 * @returns {Promise<Array<{cells: object, values: string[], text: string}>>}
 */
async function listRows(world, name) {
  const tables = await tableOf(world, name);
  try {
    await tables.first().waitFor({ state: 'visible', timeout: waitBudget(world, 'step') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(world.page, `There is no list${name ? ` in the "${name}" section` : ' on the page'}.`, {
      hint: 'open the page of the list first, for example: When I open the menu "PIM" > "Employee List"',
    });
  }
  const rows = await readRows(tables.first());
  // A list with nothing in it draws one row that says so.
  return rows.filter((r) => !/^No Records Found$/i.test(r.text));
}

/** Whether a row holds every cell of a wanted row (by column header, white space collapsed). */
function rowHas(row, wanted) {
  return Object.entries(wanted).every(([column, value]) => {
    const key = Object.keys(row.cells).find((k) => clean(k) === clean(column));
    return key !== undefined && clean(row.cells[key]) === clean(value);
  });
}

/**
 * A row of the one list of the page (or of a section) that holds a text, waited for.
 *
 * @param {object} world - The cucumber World.
 * @param {string} text - A text of the row, such as a name.
 * @param {string} [name] - The heading of the section.
 * @param {string} [button] - A button the row must have.
 * @returns {Promise<import('playwright').Locator>}
 */
async function listRow(world, text, name, button) {
  const page = world.page;
  const tables = await tableOf(world, name);
  let rows = tables.locator(sel(world, 'hr row')).filter({ hasText: text });
  // Rows alike (leave cancelled on the same days) are told apart by the button the step presses.
  if (button) rows = rows.filter({ has: page.locator('button, [role="button"]').filter({ hasText: wholeText(button) }) });
  try {
    await rows.first().waitFor({ state: 'visible', timeout: waitBudget(world, 'step') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    let found = 'no list on the page';
    if (await tables.count()) {
      const all = await readRows(tables.first());
      found = all.length ? `the rows ${quoted(all.map((r) => excerpt(r.text, 80)))}` : 'an empty list';
    }
    throw failure(page, button ? `No row of the list holds "${text}" and a "${button}" button.` : `No row of the list holds "${text}".`, {
      found,
      hint: 'search the list first, for example: When I search the employee list for "Lina Hart"',
    });
  }
  return rows.first();
}

/** The number in "(N) Records Found" (or "Record Found"), 0 for "No Records Found", or null when the page shows neither. */
async function recordsFound(world) {
  const lines = await world.page.getByText(/^\s*(\(\d+\)|No)\s+Records?\s+Found\s*$/).filter({ visible: true }).allInnerTexts();
  const text = lines.join(' ');
  const m = text.match(/\((\d+)\)\s+Records?\s+Found/);
  if (m) return Number(m[1]);
  return /No\s+Records?\s+Found/.test(text) ? 0 : null;
}

/**
 * Presses a button inside a region (a row, a dialog, a section), by its whole text or its title.
 *
 * @param {object} world - The cucumber World.
 * @param {import('playwright').Locator|import('playwright').Page} region - Where the button is.
 * @param {string} name - The text of the button.
 * @param {string} where - Where it is, for the failure ("in the row "Emma Employee"").
 * @param {string} [hint] - The next step to try.
 */
async function pressIn(world, region, name, where, hint) {
  const buttons = region.locator('button, [role="button"], input[type="submit"]');
  const byText = buttons.filter({ hasText: wholeText(name) });
  const target = byText.or(region.getByRole('button', { name, exact: true })).or(region.locator(`button[title="${name.replace(/"/g, '\\"')}"]`));
  try {
    await target.first().waitFor({ state: 'visible', timeout: waitBudget(world, 'lookup') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(world.page, `There is no button "${name}" ${where}.`, {
      found: `the buttons ${quoted(await visibleTexts(buttons))}`,
      hint: hint || 'name a button by its text, as the page shows it, letter case included.',
    });
  }
  await clickLocator(world.page, target, name, { world, hint });
}

/**
 * Confirms the "Are you Sure?" dialog of a delete.
 *
 * @param {object} world - The cucumber World.
 */
async function confirmDeletion(world) {
  const page = world.page;
  const dialog = page.locator(sel(world, 'hr dialog')).filter({ visible: true });
  try {
    await dialog.first().waitFor({ state: 'visible', timeout: waitBudget(world, 'step') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(page, 'No dialog asks to confirm a deletion.', {
      hint: 'press the delete button of a row first: When I delete the row "Webship Test Nora Quill"',
    });
  }
  await pressIn(world, dialog.first(), 'Yes, Delete', 'in the dialog');
  await dialog.first().waitFor({ state: 'hidden', timeout: waitBudget(world, 'step') });
}

/**
 * The name the user menu shows (the employee of the account), or null when nobody is signed in.
 *
 * @param {object} world - The cucumber World.
 * @returns {Promise<string|null>}
 */
async function signedInName(world) {
  const name = world.page.locator(sel(world, 'hr user name'));
  if (!(await name.count())) return null;
  return clean(await name.first().innerText());
}

module.exports = {
  PRESET_FILE,
  mergeSelectorPreset,
  sel,
  settings,
  appUrl,
  openPage,
  wholeLabel,
  wholeText,
  clean,
  quoted,
  scope,
  visibleTexts,
  fieldNames,
  findField,
  enterInField,
  chooseInField,
  fieldValue,
  notices,
  assertNotice,
  tableOf,
  listRows,
  rowHas,
  listRow,
  recordsFound,
  pressIn,
  confirmDeletion,
  signedInName,
  // Re-exported for the step files.
  waitBudget,
  eventually,
  clickLocator,
  typeLocator,
  chooseOption,
  readRows,
  fillLocator,
  oneVisible,
  failure,
  isTimeout,
  excerpt,
  gotoUrl,
  pageTextLocator,
  ifShown,
};
