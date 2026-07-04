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
	var projectCtxPath string = os.Getenv("PROJECT_CONTEXT_PATH")
	var promptCtxPath string = os.Getenv("PROMPT_CONTEXT_PATH")
	projectCtx := helpers.ReadContextFile(repoPath, projectCtxPath)
	promptCtx := helpers.ReadContextFile(repoPath, promptCtxPath)

	if projectCtx == "" || promptCtx == "" {
		return "", fmt.Errorf("project context or prompt context not found")
	}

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
