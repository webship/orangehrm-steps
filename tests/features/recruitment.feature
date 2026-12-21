@recruitment
Feature: Recruitment
  As a hiring administrator
  I want to add a candidate for a vacancy and move them on
  So that the vacancy is filled

  The vacancy "Junior Developer" is made by the build of the site. A scenario adds its own candidate, named
  "Webship Test ...", and deletes them at its end.

  Background:
    Given I log in as "administrator"

  Scenario: Add a candidate for a vacancy, shortlist them, find and delete them
    When I open the menu "Recruitment" > "Candidates"
    And I press "Add"
    Then I should see the page "Add Candidate"
    When I enter "Webship Test Kai" in the "First Name" field
    And I enter "Rivers" in the "Last Name" field
    And I choose "Junior Developer" in the "Vacancy" field
    And I enter "kai.rivers@example.com" in the "Email" field
    And I enter "Webship test candidate" in the "Notes" field
    And I check the "Consent to keep data" option
    And I press "Save"
    Then I should see the notice "Successfully Saved"
    And the page should show the status "Application Initiated"
    When I press "Shortlist"
    And I press "Save"
    Then I should see the notice "Successfully Updated"
    And the page should show the status "Shortlisted"
    When I open the menu "Recruitment" > "Candidates"
    And I choose "Junior Developer" in the "Vacancy" field
    And I press "Search"
    Then the list should have a row with:
      | Vacancy          | Candidate             | Hiring Manager | Status      |
      | Junior Developer | Webship Test Kai Rivers  | Sam Supervisor | Shortlisted |
    When I delete the row "Webship Test Kai"
    Then I should see the notice "Successfully Deleted"
    And the list should not have a row with:
      | Status      |
      | Shortlisted |

  Scenario: The form refuses a candidate without an email address
    When I open the menu "Recruitment" > "Candidates"
    And I press "Add"
    And I enter "Webship Test Kai" in the "First Name" field
    And I enter "Rivers" in the "Last Name" field
    And I enter "not-an-address" in the "Email" field
    And I press "Save"
    Then the "Email" field should show the error "Expected format: admin@example.com"
    When I enter "" in the "Email" field
    Then the "Email" field should show the error "Required"
    And I should see the page "Add Candidate"
