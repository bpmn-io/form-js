import { expect } from 'chai';
import { act, screen } from '@testing-library/preact/pure';
import userEvent from '@testing-library/user-event';

import { Form } from '../../src';

import { insertCSS, isSingleStart } from '../TestHelper';

import schema from './signal-roster.json';
import rosterCSS from './signal-roster.css';

insertCSS('signal-roster.css', rosterCSS);

const singleStart = isSingleStart('signal');

const teams = [
  {
    id: 'l2',
    name: 'L2 support',
    people: [
      'Anna Berg',
      'Tom Fischer',
      'Lena Wolf',
      'Marco Rossi',
      'Sara Novak',
      'Jonas Keller',
      'Mia Lang',
      'Ben Ortiz',
    ],
    away: ['Marco Rossi'],
  },
  {
    id: 'l3',
    name: 'L3 support',
    people: ['Eva Brandt', 'Karl Meyer', 'Nina Petrova', 'Omar Haddad', 'Julia Stein'],
    away: ['Karl Meyer'],
  },
];

const tickets = [
  {
    ticketName: 'Export to PDF fails for large invoices',
    ticketDescription:
      'Since this morning, exporting any invoice with more than 50 line items fails with "Error 500". Smaller invoices still work.',
  },
  {
    ticketName: 'Password reset email never arrives',
    ticketDescription: 'I requested a password reset three times. No email arrived, and it is not in my spam folder.',
  },
  {
    ticketName: 'Orders are duplicated through the REST API',
    ticketDescription:
      'Since your update yesterday, our ERP integration creates every order twice. The API times out, our client retries, and both requests end up as orders.',
  },
];

/**
 * Render the application that embeds the form: a team roster, standing in
 * for a CRM, next to a support ticket form. The form asks for the roster
 * through a signal button, the application answers with the available people.
 *
 * @param {HTMLElement} container
 * @param { { crmDelay?: number } } [options]
 *
 * @return { { form: Form, start: () => Promise<void>, whenIdle: () => Promise<void> } }
 */
function createSupportDesk(container, { crmDelay = 600 } = {}) {
  container.innerHTML = `
    <div class="signal-roster-host">
      <h2>Support desk app</h2>
      <p>Outside the form. Plays the CRM, check who is available.</p>
      ${teams
        .map(
          (team) => `
            <fieldset>
              <legend>${team.name}</legend>
              ${team.people
                .map(
                  (person) => `
                    <label>
                      <input type="checkbox" data-team="${team.id}" value="${person}" ${team.away.includes(person) ? '' : 'checked'}>
                      ${person}
                    </label>`,
                )
                .join('')}
            </fieldset>`,
        )
        .join('')}
    </div>
    <div>
      <div class="signal-roster-form"></div>
      <button type="button" class="signal-roster-next" hidden>Next ticket</button>
    </div>
  `;

  const formContainer = container.querySelector('.signal-roster-form');
  const nextButton = container.querySelector('.signal-roster-next');

  const form = new Form({ container: formContainer });

  let ticketIndex = 0;
  let data = {};
  let pending = Promise.resolve();

  const fetchRoster = async () => {
    await new Promise((resolve) => setTimeout(resolve, crmDelay));

    const roster = {};

    for (const team of teams) {
      roster[team.id] = Array.from(container.querySelectorAll(`input[data-team="${team.id}"]:checked`)).map(
        (checkbox) => ({ label: checkbox.value, value: checkbox.value }),
      );
    }

    return roster;
  };

  const loadTicket = () => form.importSchema(schema, tickets[ticketIndex]);

  const updateRoster = async () => {
    form.setProperty('disabled', true);

    const roster = await fetchRoster();

    singleStart && console.log('Host sends roster', roster);

    await form.importSchema(schema, { ...data, roster });

    form.setProperty('disabled', false);
  };

  form.on('changed', (event) => {
    data = event.data;
  });

  form.on('button.signal', (event) => {
    singleStart && console.log('Form <button.signal>', event);

    if (event.signal.name === 'update-roster') {
      pending = updateRoster();
    }
  });

  form.on('submit', (event) => {
    singleStart && console.log('Form <submit>', event);

    if (Object.keys(event.errors).length) {
      return;
    }

    formContainer.hidden = true;
    nextButton.hidden = false;
  });

  nextButton.addEventListener('click', () => {
    ticketIndex = (ticketIndex + 1) % tickets.length;

    formContainer.hidden = false;
    nextButton.hidden = true;

    loadTicket();
  });

  return { form, start: loadTicket, whenIdle: () => pending };
}

describe('signal button - support desk example', function () {
  let container, form, supportDesk;

  beforeEach(async function () {
    container = document.createElement('div');
    container.classList.add('signal-roster');

    document.body.appendChild(container);

    supportDesk = createSupportDesk(container, singleStart ? {} : { crmDelay: 100 });

    form = supportDesk.form;

    await act(() => supportDesk.start());
  });

  !singleStart &&
    afterEach(function () {
      document.body.removeChild(container);
      form.destroy();
    });

  const click = (element) => act(() => userEvent.click(element));

  const escalateTo = async (team) => {
    await click(screen.getByLabelText('Escalate to L2/L3 support'));
    await click(screen.getByLabelText(team));
  };

  const clickUpdateRoster = () => click(screen.getByText('Update team roster from CRM'));

  const updateRoster = async () => {
    await clickUpdateRoster();
    await act(() => supportDesk.whenIdle());
  };

  const getAssigneeOptions = async () => {
    await click(container.querySelector('.fjs-form-field-select .fjs-input-group'));

    const options = Array.from(container.querySelectorAll('.fjs-dropdownlist-item')).map((item) => item.textContent);

    await click(container.querySelector('.fjs-form-field-label'));

    return options;
  };

  (singleStart ? it.only : it)('should open the ticket', function () {
    // then
    expect(screen.getByLabelText('Subject').value).to.eql('Export to PDF fails for large invoices');
    expect(form._getState().data.strategy).not.to.exist;
  });

  it('should offer the people the host sends on signal', async function () {
    // given
    await escalateTo('L2 support');

    // assume
    expect(container.querySelector('.fjs-form-field-select')).not.to.exist;

    // when
    await updateRoster();

    // then
    expect(await getAssigneeOptions()).to.eql([
      'Anna Berg',
      'Tom Fischer',
      'Lena Wolf',
      'Sara Novak',
      'Jonas Keller',
      'Mia Lang',
      'Ben Ortiz',
    ]);
  });

  it('should disable the form while the host fetches the roster', async function () {
    // given
    await escalateTo('L2 support');

    // when
    await clickUpdateRoster();

    // then
    expect(form._getState().properties.disabled).to.be.true;
    expect(screen.getByText('Update team roster from CRM').disabled).to.be.true;

    // when
    await act(() => supportDesk.whenIdle());

    // then
    expect(form._getState().properties.disabled).to.be.false;
    expect(screen.getByText('Update team roster from CRM').disabled).to.be.false;
  });

  it('should keep the roster until the next signal', async function () {
    // given
    await escalateTo('L2 support');
    await updateRoster();

    // when
    await click(screen.getByLabelText('Lena Wolf'));

    // then
    expect(await getAssigneeOptions()).to.include('Lena Wolf');

    // when
    await updateRoster();

    // then
    expect(await getAssigneeOptions()).not.to.include('Lena Wolf');
  });

  it('should keep the answer when the roster updates', async function () {
    // given
    await escalateTo('L3 support');

    // when
    await updateRoster();

    // then
    expect(form._getState().data).to.include({ strategy: 'escalate', team: 'l3' });
    expect(await getAssigneeOptions()).to.eql(['Eva Brandt', 'Nina Petrova', 'Omar Haddad', 'Julia Stein']);
  });

  it('should offer the next ticket after submit', async function () {
    // given
    await click(screen.getByLabelText('Reply to the ticket'));
    await act(() => userEvent.type(screen.getByLabelText(/Your reply/), 'We sent a new link.'));

    // when
    await click(screen.getByText('Send'));

    // then
    expect(container.querySelector('.signal-roster-form').hidden).to.be.true;

    // when
    await click(screen.getByText('Next ticket'));

    // then
    expect(screen.getByLabelText('Subject').value).to.eql('Password reset email never arrives');
    expect(form._getState().data.strategy).not.to.exist;
  });
});
