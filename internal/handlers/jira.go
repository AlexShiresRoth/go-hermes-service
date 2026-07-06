package handlers

import (
	git "ai-services/internal/connectors"
	hermes "ai-services/internal/connectors"
	"ai-services/internal/types/models"
	"encoding/json"
	"io"
	"log"
	"net/http"
	"os"
)

// this is a mock function to get a ticket from the Jira API
func getTicket(key string, summary string, description string) models.JiraIssue {
	var ticket models.JiraIssue

	ticket.IssueID = key
	ticket.Summary = summary
	ticket.Description = description

	return ticket
}

func processTicket(key string, summary string, description string) (string, error) {
	log.Println("Processing ticket", key)
	ticket := getTicket(key, summary, description)
	return hermes.BuildPrompt(ticket)
}

func JiraWebhookHandler(w http.ResponseWriter, r *http.Request) {
	log.Println("Jira webhook received")

	var repoPath string = os.Getenv("HERMES_REPO_PATH")

	var webhook models.JiraIssue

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

	log.Println("Webhook key received", webhook.IssueID)

	prompt, err := processTicket(webhook.IssueID, webhook.Summary, webhook.Description)

	if err != nil {
		log.Println("Error processing ticket", err)
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	go func() {
		if _, err := git.PrepareBranch(repoPath, webhook.IssueID); err != nil {
			log.Println("Error preparing branch", err)
			return
		}

		if _, err := git.ExecuteHermes(prompt, repoPath); err != nil {
			log.Println("Error executing Hermes", err)
			return
		}

		commit, err := git.CommitChanges(repoPath, webhook.IssueID)

		if err != nil {
			log.Println("Error committing changes", err)
			return
		}

		log.Println("Commit result", commit)
	}()

	w.WriteHeader(http.StatusAccepted)
}
