package handlers

import (
	git "ai-services/internal/connectors"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"os/exec"
)

type JiraIssue struct {
	Key         string `json:"key"`
	Title       string `json:"title"`
	Description string `json:"description"`
}

type JiraWebhook struct {
	Issue struct {
		Key         string `json:"key"`
		Title       string `json:"title"`
		Description string `json:"description"`
	} `json:"issue"`
}

// this is a mock function to get a ticket from the Jira API
func getTicket(key string) JiraIssue {
	var ticket JiraIssue

	ticket.Key = key
	ticket.Title = "Test Ticket"
	ticket.Description = "Change the color of all paragraph elements to red"

	return ticket
}

func buildPrompt(ticket JiraIssue, repoPath string) (string, error) {
	guidelines, err := os.ReadFile("prompts/iris-frontend/coding-guidelines.md")

	if err != nil {
		return "", err
	}

	architecture, err := os.ReadFile("prompts/iris-frontend/architecture.md")

	if err != nil {
		return "", err
	}

	return fmt.Sprintf(`
IMPORTANT: You are working exclusively inside the repository at %s.
Only read and modify files within that directory. Do not search or edit files outside of it.

%s
%s
JIRA
Title:
%s
Description:
%s
`,
		repoPath,
		guidelines,
		architecture,
		ticket.Title,
		ticket.Description), nil

}

func processTicket(key string, repoPath string) (string, error) {
	log.Println("Processing ticket", key)
	ticket := getTicket(key)

	return buildPrompt(ticket, repoPath)

}

func executeHermes(prompt string, repoPath string) (string, error) {

	cmd := exec.Command(
		"hermes",
		"chat",
		"-q", prompt,
		"--quiet", // suppress banner/spinner/tool previews
		"--yolo",  // skip dangerous command approval prompts (needed for unattended code changes)
	)

	cmd.Dir = repoPath

	output, err := cmd.CombinedOutput()

	log.Println("Hermes output", string(output))

	if err != nil {
		log.Println("Hermes error", err, string(output))
		return "", err
	}

	return string(output), nil
}

func JiraWebhookHandler(w http.ResponseWriter, r *http.Request) {
	log.Println("Jira webhook received")

	var repoPath string = os.Getenv("HERMES_REPO_PATH")

	var webhook JiraWebhook

	body, err := io.ReadAll(r.Body)

	if err != nil {
		log.Println("Error reading body", err)
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	log.Println("Webhook body", string(body))

	if err := json.Unmarshal(body, &webhook); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	log.Println("Webhook key received", webhook.Issue.Key)

	prompt, err := processTicket(webhook.Issue.Key, repoPath)

	if err != nil {
		log.Println("Error processing ticket", err)
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	go func() {
		if _, err := git.PrepareBranch(repoPath, webhook.Issue.Key); err != nil {
			log.Println("Error preparing branch", err)
			return
		}

		if _, err := executeHermes(prompt, repoPath); err != nil {
			log.Println("Error executing Hermes", err)
			return
		}

		status, err := git.RunGit(repoPath, "status")

		if err != nil {
			log.Println("Error getting status", err)
			return
		}

		log.Println("Status after execution", status)
	}()

	w.WriteHeader(http.StatusAccepted)
}
