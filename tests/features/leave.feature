@leave
Feature: Leave
  As an employee
  I want to apply for leave, have my supervisor approve it and see my balance
  So that my days off are agreed and counted

  The employee has 12 days of "Webship Annual" in each leave period, and every day of the week is a working day on
  the test site. A scenario applies for leave a week from today and cancels it at its end, so the balance is 12 days
  again.

  Scenario: Apply, approve, see the balance, cancel
    Given I log in as "employee"
    When I open the menu "Leave" > "Apply"
    And I choose "Webship Annual" in the "Leave Type" field
    Then the leave balance should be "12.00 Day(s)"
    When I apply for "Webship Annual" leave from "[relative:+7 days#YYYY-MM-DD]" to "[relative:+8 days#YYYY-MM-DD]" with the comment "Webship test leave"
    Then I should see the notice "Successfully Saved"
    When I open the menu "Leave" > "My Leave"
    And I enter "[relative:+7 days#YYYY-MM-DD]" in the "From Date" field
    And I enter "[relative:+8 days#YYYY-MM-DD]" in the "To Date" field
    And I press "Search"
    Then the list should have a row with:
      | Date                                                          | Leave Type     | Leave Balance (Days) | Number of Days | Status                  | Comments           |
      | [relative:+7 days#YYYY-MM-DD] to [relative:+8 days#YYYY-MM-DD] | Webship Annual | 10.00                | 2.00           | Pending Approval (2.00) | Webship test leave |

    When I log in as "supervisor"
    And I open the menu "Leave" > "Leave List"
    And I enter "[relative:+7 days#YYYY-MM-DD]" in the "From Date" field
    And I enter "[relative:+8 days#YYYY-MM-DD]" in the "To Date" field
    And I press "Search"
    Then the list should have a row with:
      | Employee Name | Leave Type     | Status                  |
      | Emma Employee | Webship Annual | Pending Approval (2.00) |
    When I press "Approve" in the row "Emma Employee"
    Then I should see the notice "Successfully Updated"

    When I log in as "employee"
    And I open the menu "Leave" > "My Leave"
    And I enter "[relative:+7 days#YYYY-MM-DD]" in the "From Date" field
    And I enter "[relative:+8 days#YYYY-MM-DD]" in the "To Date" field
    And I press "Search"
    Then the list should have a row with:
      | Date                                                          | Status           |
      | [relative:+7 days#YYYY-MM-DD] to [relative:+8 days#YYYY-MM-DD] | Scheduled (2.00) |
    When I press "Cancel" in the row "[relative:+7 days#YYYY-MM-DD] to [relative:+8 days#YYYY-MM-DD]"
    Then I should see the notice "Successfully Updated"
    And the list should have a row with:
      | Date                                                          | Status           |
      | [relative:+7 days#YYYY-MM-DD] to [relative:+8 days#YYYY-MM-DD] | Cancelled (2.00) |
    And the list should not have a row with:
      | Date                                                          | Status           |
      | [relative:+7 days#YYYY-MM-DD] to [relative:+8 days#YYYY-MM-DD] | Scheduled (2.00) |
    When I open the menu "Leave" > "Apply"
    And I choose "Webship Annual" in the "Leave Type" field
    Then the leave balance should be "12.00 Day(s)"

  Scenario: The form refuses a last day before the first
    Given I log in as "employee"
    When I open the menu "Leave" > "Apply"
    And I choose "Webship Annual" in the "Leave Type" field
    And I enter "[relative:+9 days#YYYY-MM-DD]" in the "From Date" field
    And I enter "[relative:+7 days#YYYY-MM-DD]" in the "To Date" field
    Then the "To Date" field should show the error "To date should be after from date"
    When I press "Apply"
    Then I should not see the notice "Successfully Saved"
    And I should see the page "Apply Leave"
