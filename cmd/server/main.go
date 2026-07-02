package main

import (
	"ai-services/internal/handlers"
	"log"
	"net/http"

	"github.com/joho/godotenv"
)

func main() {
	err := godotenv.Load()

	if err != nil {
		log.Fatal("Error loading .env file")
	}

	http.HandleFunc("/webhook/jira", handlers.JiraWebhookHandler)

	log.Println("Server is running on port 8080")

	log.Fatal(http.ListenAndServe(":8080", nil))
}
