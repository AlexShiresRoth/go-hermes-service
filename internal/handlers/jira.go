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
	ticket.Description = "Change the color of paragraph elements to blue, and all heading elements to be gold"

	return ticket
}

func buildPrompt(ticket JiraIssue, repoPath string) (string, error) {
	return fmt.Sprintf(`
You are a senior frontend engineer. Make the following code change inside the repository at %s.

Rules:
- Only edit files under %s
- Use search_files with path="%s" to find files
- After every edit, verify with the terminal tool that the change is on disk

JIRA
Title:
%s
Description:
%s
`,
		repoPath, repoPath, repoPath,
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
		"-z", prompt,
		"--yolo",
	)

	cmd.Dir = repoPath
	cmd.Stdin = nil
	cmd.Env = append(os.Environ(),
		"TERM=dumb",
		"HERMES_REPO_ROOT="+repoPath,
		"HERMES_PROFILE=ai-services",
	)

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

		commit, err := git.CommitChanges(repoPath, webhook.Issue.Key)
		if err != nil {
			log.Println("Error committing changes", err)
			return
		}

		log.Println("Commit result", commit)
	}()

	w.WriteHeader(http.StatusAccepted)
}
