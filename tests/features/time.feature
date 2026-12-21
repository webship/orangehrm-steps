@time
Feature: Timesheets
  As an employee
  I want to log my hours in the timesheet of the week and submit it to my supervisor
  So that my time is approved

  The timesheet is the one of the current week. At its end the scenario takes the timesheet back as the
  administrator: reset, its hours cleared, rejected, so the next run starts from a timesheet with no hours.

  Scenario: Log hours, submit, approve, then reset and clear
    Given I log in as "employee"
    When I open the menu "Time" > "Timesheets" > "My Timesheets"
    Then I should see the page "My Timesheet"
    When I press "Edit"
    And I log "8:00" hours on "Mon" for the project "Payroll Revamp" and the activity "Development"
    And I log "4:30" hours on "Tue" for the project "Payroll Revamp" and the activity "Development"
    And I press "Save"
    Then I should see the notice "Successfully Saved"
    And the timesheet should show "08:00" on "Mon" for "Payroll Revamp"
    And the timesheet should show "04:30" on "Tue" for "Payroll Revamp"
    And the timesheet should show "12:30" on "Total" for "Payroll Revamp"
    And the timesheet should not show "08:00" on "Wed" for "Payroll Revamp"
    When I press "Submit"
    Then I should see the notice "Timesheet Submitted"
    And the page should show the status "Submitted"

    When I log in as "supervisor"
    And I open the timesheet of "Emma Employee"
    Then the page should show the status "Submitted"
    And the timesheet should show "12:30" on "Total" for "Payroll Revamp"
    When I press "Approve"
    Then I should see the notice "Timesheet Approved"
    And the page should show the status "Approved"
    And the list in the "Actions Performed on the Timesheet" section should have a row with:
      | Actions   | Performed By   |
      | Submitted | Emma Employee  |
      | Approved  | Sam Supervisor |

    When I log in as "administrator"
    And I open the timesheet of "Emma Employee"
    And I press "Reset"
    Then I should see the notice "Timesheet Reset"
    And the page should show the status "Submitted"
    When I press "Edit"
    And I log "" hours on "Mon" for the project "Payroll Revamp" and the activity "Development"
    And I log "" hours on "Tue" for the project "Payroll Revamp" and the activity "Development"
    And I press "Save"
    Then I should see the notice "Successfully Saved"
    And the timesheet should show "00:00" on "Total" for "Payroll Revamp"
    When I press "Reject"
    Then I should see the notice "Timesheet Rejected"
    And the page should show the status "Rejected"

  Scenario: A row removed from the form is not kept
    Given I log in as "employee"
    When I open the menu "Time" > "Timesheets" > "My Timesheets"
    And I press "Edit"
    And I log "1:00" hours on "Wed" for the project "Payroll Revamp" and the activity "Development"
    And I remove the timesheet row "Payroll Revamp"
    And I press "Cancel"
    Then I should see the page "My Timesheet"
    And the timesheet should not show "01:00" on "Wed" for "Payroll Revamp"
