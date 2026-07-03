package connectors

import (
	"ai-services/internal/helpers"
	"ai-services/internal/types/models"
	"fmt"
	"log"
	"os"
	"os/exec"
)

func BuildPrompt(ticket models.JiraIssue, repoPath string) (string, error) {
	projectCtx := helpers.ReadContextFile(repoPath, "hermes/projects/new-iris-frontend.md")
	promptCtx := helpers.ReadContextFile(repoPath, "hermes/prompts/new-iris-frontend.md")

	return fmt.Sprintf(`%s

%s

Your working directory is %s. Before doing anything else, run this terminal command to confirm your location:
cd %s

JIRA ticket to implement:
Title: %s
Description: %s
`,
		projectCtx, promptCtx,
		repoPath, repoPath,
		ticket.Title,
		ticket.Description), nil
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
