@employees
Feature: The employee list
  As an HR administrator
  I want to search the employee list
  So that I find an employee by their name and read their row

  Background:
    Given I log in as "administrator"

  Scenario: The list holds the employees of the site
    When I open the menu "PIM" > "Employee List"
    Then I should see the page "Employee Information"
    And the list should count 6 records
    And the list should have a row with:
      | Id   | First (& Middle) Name | Last Name  |
      | 0001 | Ada                   | Lovegood   |
      | 0002 | Sam                   | Supervisor |
      | 0003 | Emma                  | Employee   |

  Scenario: A search by name finds one employee and their supervisor
    When I search the employee list for "Emma Employee"
    Then the list should count 1 record
    And the list should have a row with:
      | First (& Middle) Name | Last Name | Supervisor     |
      | Emma                  | Employee  | Sam Supervisor |

  Scenario: A search by a part of a name finds every employee that has it
    When I search the employee list for "Ha"
    Then the list should have a row with:
      | First (& Middle) Name | Last Name |
      | Lina                  | Hart      |
      | Omar                  | Haddad    |
    And the list should not have a row with:
      | First (& Middle) Name |
      | Ada                   |

  Scenario: A search that finds nobody
    When I search the employee list for "Nobody Here"
    Then the list should count 0 records
    And the list should not have a row with:
      | First (& Middle) Name |
      | Emma                  |
