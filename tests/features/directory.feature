@directory
Feature: The directory
  As an employee
  I want to find a colleague in the directory
  So that I know who works here

  Background:
    Given I log in as "employee"

  Scenario: The directory shows the employees of the site
    When I open the menu "Directory"
    Then I should see the page "Directory"
    And the directory should show "Sam Supervisor"
    And the directory should show "Ada Lovegood"
    And the directory should show "Lina Hart"

  Scenario: A search by name shows one employee
    When I search the directory for "Lina Hart"
    Then the directory should show "Lina Hart"
    And the directory should not show "Sam Supervisor"
    And the list should count 1 record
