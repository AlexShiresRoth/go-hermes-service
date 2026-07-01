package main

import (
	"ai-services/internal/handlers"
	"log"
	"net/http"
)

func main() {
	http.HandleFunc("/webhook/jira", handlers.JiraWebhookHandler)

	log.Println("Server is running on port 8080")

	log.Fatal(http.ListenAndServe(":8080", nil))
}
