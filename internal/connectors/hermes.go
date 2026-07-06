package connectors

import (
	"ai-services/internal/types/models"
	"fmt"
	"log"
	"os"
	"os/exec"
)

func BuildPrompt(ticket models.JiraIssue) (string, error) {
	return fmt.Sprintf("Implement this Jira ticket:\nID: %s\nSummary: %s\nDescription: %s",
		ticket.IssueID, ticket.Summary, ticket.Description), nil
}

func ExecuteHermes(prompt string, repoPath string) (string, error) {
	cmd := exec.Command(
		"hermes",
		"--profile", "ai-services",
		"-z", prompt,
		"--yolo",
	)

	cmd.Dir = repoPath
	cmd.Stdin = nil
	cmd.Env = append(os.Environ(),
		"TERMINAL_CWD="+repoPath,
	)

	output, err := cmd.CombinedOutput()

	log.Println("Hermes output", string(output))

	if err != nil {
		log.Println("Hermes error", err, string(output))
		return "", err
	}
	return string(output), nil
}
