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
func getTicket(key string, title string, description string) models.JiraIssue {
	var ticket models.JiraIssue

	ticket.Key = key
	ticket.Title = title
	ticket.Description = description

	return ticket
}

func processTicket(key string, title string, description string, repoPath string) (string, error) {
	log.Println("Processing ticket", key)

	ticket := getTicket(key, title, description)

	return hermes.BuildPrompt(ticket, repoPath)

}

func JiraWebhookHandler(w http.ResponseWriter, r *http.Request) {
	log.Println("Jira webhook received")

	var repoPath string = os.Getenv("HERMES_REPO_PATH")

	var webhook models.JiraWebhook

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

	prompt, err := processTicket(webhook.Issue.Key, webhook.Issue.Title, webhook.Issue.Description, repoPath)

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

		if _, err := git.ExecuteHermes(prompt, repoPath); err != nil {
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
