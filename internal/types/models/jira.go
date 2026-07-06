package models

type JiraIssue struct {
	IssueID     string `json:"issueId"`
	Summary     string `json:"summary"`
	Description string `json:"description"`
}
