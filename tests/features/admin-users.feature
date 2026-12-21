@admin
Feature: The system users
  As an administrator
  I want to find the accounts of the system by their name, role and status
  So that I know who may sign in and with which role

  Background:
    Given I log in as "administrator"
    And I open the menu "Admin" > "User Management" > "Users"

  Scenario: The list holds the accounts of the site
    Then I should see the page "System Users"
    And the list should have a row with:
      | Username      | User Role | Employee Name  | Status  |
      | administrator | Admin     | Ada Lovegood   | Enabled |
      | supervisor    | ESS       | Sam Supervisor | Enabled |
      | employee      | ESS       | Emma Employee  | Enabled |

  Scenario: A search by username finds one account
    When I enter "supervisor" in the "Username" field
    And I press "Search"
    Then the list should count 1 record
    And the list should have a row with:
      | Username   | User Role | Employee Name  |
      | supervisor | ESS       | Sam Supervisor |
    And the list should not have a row with:
      | Username      |
      | administrator |

  Scenario: A search by role and employee name
    When I choose "ESS" in the "User Role" field
    And I press "Search"
    Then the list should count 2 records
    When I choose "Emma Employee" in the "Employee Name" field by typing "Emma"
    And I press "Search"
    Then the list should count 1 record
    And the list should have a row with:
      | Username | Employee Name |
      | employee | Emma Employee |
