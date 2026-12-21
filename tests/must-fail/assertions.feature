@must-fail
Feature: Assertions that must fail
  Each scenario asserts what the test site is not, at its last step. tests/check-must-fail.js runs them and checks that
  each one fails with the message of its description, a hint and the page, so that a step that would pass anywhere is
  caught. They only read the site; nothing they try is saved.

  Scenario: An account is not another
    Fails with: The session is not that of "administrator" (Ada Lovegood).
    Given I log in as "employee"
    Then I should be logged in as "administrator"

  Scenario: A signed-in account is not a visitor
    Fails with: The session of "Emma Employee" is open, but nobody should be signed in.
    Given I log in as "employee"
    Then I should not be logged in

  Scenario: A visitor is not signed in
    Fails with: Nobody is signed in.
    When I try to log in with the username "employee" and the password "not-the-password"
    Then I should be logged in

  Scenario: An account that is not in the users registry
    Fails with: There is no account "manager" in worldParameters.users.
    Given I log in as "manager"

  @js-off
  Scenario: A wrong password is not refused with another message
    Fails with: The sign-in form does not say "Account disabled".
    When I try to log in with the username "employee" and the password "not-the-password"
    Then the sign-in should be refused with "Account disabled"

  Scenario: A right password is not refused
    Fails with: The sign-in was not refused: the session of "Emma Employee" is open.
    Given I log in as "employee"
    Then the sign-in should be refused with "Invalid credentials"

  Scenario: An employee has no administration module
    Fails with: The main menu offers no "Admin".
    Given I log in as "employee"
    Then the main menu should offer "Admin"

  Scenario: The administrator has the administration module
    Fails with: The main menu offers "Admin", but it should not.
    Given I log in as "administrator"
    Then the main menu should not offer "Admin"

  Scenario: A module the main menu does not offer
    Fails with: The main menu offers no "Payroll".
    Given I log in as "employee"
    When I open the menu "Payroll"

  Scenario: An item the top menu does not offer
    Fails with: The "Leave" pages offer no "Assign Leave" in their top menu.
    Given I log in as "employee"
    When I open the menu "Leave" > "Assign Leave"

  Scenario: A page is not another
    Fails with: The page is not the "Apply Leave" page.
    Given I log in as "employee"
    When I open the menu "Leave" > "My Leave"
    Then I should see the page "Apply Leave"

  Scenario: A field that the form does not have
    Fails with: There is no field "Salary".
    Given I log in as "administrator"
    When I open the menu "PIM" > "Add Employee"
    And I enter "1000" in the "Salary" field

  Scenario: A list offers no such option
    Fails with: "Leave Type" offered no option "Sick Leave".
    Given I log in as "employee"
    When I open the menu "Leave" > "Apply"
    And I choose "Sick Leave" in the "Leave Type" field

  Scenario: A list is not a box to type in
    Fails with: The field "Leave Type" is a list to choose from, not a box to type in.
    Given I log in as "employee"
    When I open the menu "Leave" > "Apply"
    And I enter "Webship Annual" in the "Leave Type" field

  Scenario: A field does not show another value
    Fails with: The "Employee Id" field does not show "0099".
    Given I log in as "administrator"
    When I search the employee list for "Lina Hart"
    And I open the row "Lina"
    Then the "Employee Id" field should show "0099"

  Scenario: A field shows no error it does not have
    Fails with: The "Last Name" field does not show the error "Required".
    Given I log in as "administrator"
    When I open the menu "PIM" > "Add Employee"
    Then the "Last Name" field should show the error "Required"

  Scenario: No notice shows without an action
    Fails with: No notice "Successfully Saved" showed.
    Given I log in as "employee"
    When I open the menu "Leave" > "Apply"
    Then I should see the notice "Successfully Saved"

  Scenario: The list has no such row
    Fails with: The list has no row with those cells.
    Given I log in as "administrator"
    When I open the menu "Admin" > "User Management" > "Users"
    Then the list should have a row with:
      | Username | User Role |
      | employee | Admin     |

  Scenario: The list has the row it should not have
    Fails with: The list has a row with those cells, but it should not.
    Given I log in as "administrator"
    When I open the menu "Admin" > "User Management" > "Users"
    Then the list should not have a row with:
      | Username |
      | employee |

  Scenario: The list does not count another number
    Fails with: The list does not count 5 records.
    Given I log in as "administrator"
    When I open the menu "Admin" > "User Management" > "Users"
    Then the list should count 5 records

  Scenario: A row without the button pressed
    Fails with: No row of the list holds "employee" and a "Approve" button.
    Given I log in as "administrator"
    When I open the menu "Admin" > "User Management" > "Users"
    And I press "Approve" in the row "employee"

  Scenario: A row the list does not hold
    Fails with: No row of the list holds "Webship Test Nobody".
    Given I log in as "administrator"
    When I open the menu "Admin" > "User Management" > "Users"
    And I delete the row "Webship Test Nobody"

  Scenario: The directory does not show a name it does not hold
    Fails with: The directory does not show "Webship Test Nobody".
    Given I log in as "employee"
    When I open the menu "Directory"
    Then the directory should show "Webship Test Nobody"

  Scenario: The directory shows a name it holds
    Fails with: The directory shows "Sam Supervisor", but it should not.
    Given I log in as "employee"
    When I open the menu "Directory"
    Then the directory should not show "Sam Supervisor"

  Scenario: The leave balance is not another
    Fails with: The leave balance is not "3.00 Day(s)".
    Given I log in as "employee"
    When I open the menu "Leave" > "Apply"
    And I choose "Webship Annual" in the "Leave Type" field
    Then the leave balance should be "3.00 Day(s)"

  Scenario: Leave over the balance is refused
    Fails with: was not applied for.
    Given I log in as "employee"
    When I apply for "Webship Annual" leave from "[relative:+7 days#YYYY-MM-DD]" to "[relative:+26 days#YYYY-MM-DD]"

  Scenario: The timesheet does not show other hours
    Fails with: The timesheet does not show "09:00" on Mon for "Payroll Revamp".
    Given I log in as "employee"
    When I open the menu "Time" > "Timesheets" > "My Timesheets"
    Then the timesheet should show "09:00" on "Mon" for "Payroll Revamp"

  Scenario: A day the timesheet does not have
    Fails with: The timesheet has no day "Funday".
    Given I log in as "employee"
    When I open the menu "Time" > "Timesheets" > "My Timesheets"
    Then the timesheet should show "00:00" on "Funday" for "Payroll Revamp"

  Scenario: Hours need a timesheet open for editing
    Fails with: No timesheet is open for editing.
    Given I log in as "employee"
    When I open the menu "Time" > "Timesheets" > "My Timesheets"
    And I log "1:00" hours on "Mon" for the project "Payroll Revamp" and the activity "Development"

  Scenario: A page does not show another status
    Fails with: The page does not show the status "Approved".
    Given I log in as "employee"
    When I open the menu "Time" > "Timesheets" > "My Timesheets"
    Then the page should show the status "Approved"

  Scenario: A section the page does not have
    Fails with: There is no section "Salary" on the page.
    Given I log in as "administrator"
    When I search the employee list for "Lina Hart"
    And I open the row "Lina"
    And I press "Save" in the "Salary" section

  Scenario: An option the form does not have
    Fails with: There is no option "Other" to check.
    Given I log in as "administrator"
    When I search the employee list for "Lina Hart"
    And I open the row "Lina"
    And I check the "Other" option
