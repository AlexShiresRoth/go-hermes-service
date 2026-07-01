package handlers

import (
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
)

type JiraIssue struct {
	Key         string `json:"key"`
	Title       string `json:"title"`
	Description string `json:"description"`
}

type JiraWebhook struct {
	Issue struct {
		Key string `json:"key"`
	} `json:"issue"`
}

// this is a mock function to get a ticket from the Jira API
func getTicket(key string) JiraIssue {
	var ticket JiraIssue

	ticket.Key = key
	ticket.Title = "Test Ticket"
	ticket.Description = "Change the color of any text to red"

	return ticket
}

func buildPrompt(ticket JiraIssue) string {
	guidelines, err := os.ReadFile("prompts/iris-frontend/coding-guidelines.md")

	if err != nil {
		return ""
	}

	architecture, err := os.ReadFile("prompts/iris-frontend/architecture.md")

	if err != nil {
		return ""
	}

	return fmt.Sprintf(`
	%s
	%s
	JIRA
	Title:
	%s
	Description:
	%s
	`,
		guidelines,
		architecture,
		ticket.Title,
		ticket.Description)

}

func processTicket(key string) {
	log.Println("Processing ticket", key)
	ticket := getTicket(key)

	prompt := buildPrompt(ticket)

	fmt.Println(prompt)
	log.Println(prompt)
}

func JiraWebhookHandler(w http.ResponseWriter, r *http.Request) {
	log.Println("Jira webhook received")
	var webhook JiraWebhook

	if err := json.NewDecoder(r.Body).Decode(&webhook); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	log.Println("Webhook", webhook)

	go processTicket(webhook.Issue.Key)

	w.WriteHeader(http.StatusAccepted)
}
