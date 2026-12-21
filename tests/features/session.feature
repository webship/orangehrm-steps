@session
Feature: Signing in and out
  As a person who works with the HR system
  I want to sign in with my own account and see the modules of my role
  So that I reach my own work and nobody else's

  Scenario: The administrator signs in, sees every module and signs out
    Given I log in as "administrator"
    Then I should be logged in as "administrator"
    And I should see the page "Dashboard"
    And the main menu should offer "Admin"
    And the main menu should offer "PIM"
    And the main menu should offer "Recruitment"
    When I log out
    Then I should not be logged in

  Scenario: An employee sees only the modules of the employee role
    Given I log in as "employee"
    Then I should be logged in as "employee"
    And I should not be logged in as "administrator"
    And the main menu should offer "Leave"
    And the main menu should offer "Directory"
    And the main menu should not offer "Admin"
    And the main menu should not offer "PIM"
    When I log out
    Then I should not be logged in

  Scenario: A wrong password is refused
    When I try to log in with the username "employee" and the password "not-the-password"
    Then the sign-in should be refused with "Invalid credentials"
    And I should not be logged in

  Scenario: An empty form is refused field by field
    When I try to log in with the username "" and the password ""
    Then the sign-in should be refused with "Required"
    And the "Username" field should show the error "Required"
    And the "Password" field should show the error "Required"
    And I should not be logged in

  Scenario: The menu at the top of a module opens its pages
    Given I log in as "employee"
    When I open the menu "Leave" > "Apply"
    Then I should see the page "Apply Leave"
    When I open the menu "Leave" > "Entitlements" > "My Entitlements"
    Then I should see the page "My Leave Entitlements"
    When I open the menu "Time" > "Timesheets" > "My Timesheets"
    Then I should see the page "My Timesheet"
