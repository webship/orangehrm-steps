@employees
Feature: Employees and their personal details
  As an HR administrator
  I want to add an employee and fill in their personal details
  So that the employee list and the directory know them

  A scenario adds its own employee, named "Webship Test ...", and deletes it at its end.

  Background:
    Given I log in as "administrator"

  Scenario: Add an employee, fill in the personal details, find and delete them
    When I add the employee "Webship Test Nora Quill" with the id "9001"
    Then I should see the page "Personal Details"
    And the "Employee Id" field should show "9001"
    When I enter "DL-4410" in the "Driver's License Number" field
    And I enter "1990-04-12" in the "Date of Birth" field
    And I choose "Single" in the "Marital Status" field
    And I choose "Canadian" in the "Nationality" field
    And I check the "Female" option
    And I press "Save" in the "Personal Details" section
    Then I should see the notice "Successfully Updated"
    When I reload the page
    Then the "Driver's License Number" field should show "DL-4410"
    And the "Date of Birth" field should show "1990-04-12"
    And the "Marital Status" field should show "Single"
    And the "Nationality" field should show "Canadian"
    And the "Gender" field should show "Female"
    When I search the employee list for "Webship Test Nora"
    Then the list should count 1 record
    And the list should have a row with:
      | Id   | First (& Middle) Name | Last Name |
      | 9001 | Webship Test Nora     | Quill     |
    When I delete the row "Webship Test Nora"
    Then I should see the notice "Successfully Deleted"
    And the list should not have a row with:
      | Id   |
      | 9001 |

  Scenario: The form refuses an employee without a last name
    When I open the menu "PIM" > "Add Employee"
    And I enter "Webship Test Nora" in the "First Name" field
    And I press "Save"
    Then the "Last Name" field should show the error "Required"
    And the "First Name" field should not show the error "Required"
    And I should see the page "Add Employee"
