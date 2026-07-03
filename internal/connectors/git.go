package connectors

import (
	"fmt"
	"log"
	"os/exec"
)

func RunGit(repoPath string, args ...string) (string, error) {
	cmd := exec.Command("git", args...)
	cmd.Dir = repoPath

	output, err := cmd.CombinedOutput()

	if err != nil {
		log.Println("Git error", err)
		return "", err
	}

	log.Println("Git output", string(output))

	return string(output), nil
}

func PrepareBranch(repoPath string, ticketKey string) (string, error) {
	branchName := fmt.Sprintf("ATP-%s", ticketKey)
	log.Println("Preparing branch", repoPath, ticketKey)

	if output, err := RunGit(repoPath, "fetch", "origin"); err != nil {
		log.Println("Git fetch error", err, output)
		return "", err
	}

	if output, err := RunGit(repoPath, "checkout", "main"); err != nil {
		log.Println("Git checkout error", err, output)
		return "", err
	}

	if output, err := RunGit(repoPath, "reset", "--hard", "origin/main"); err != nil {
		log.Println("Git reset error", err, output)
		return "", err
	}

	if output, err := RunGit(repoPath, "checkout", "-B", branchName); err != nil {
		log.Println("Git checkout error", err, output)
		return "", err
	}

	return RunGit(repoPath, "status")
}

func CommitChanges(repoPath string, ticketKey string) (string, error) {
	if _, err := RunGit(repoPath, "add", "-A"); err != nil {
		return "", err
	}

	status, err := RunGit(repoPath, "status", "--porcelain", "--untracked-files=all")
	if err != nil {
		return "", err
	}
	if status == "" {
		log.Println("No changes to commit")
		return "nothing to commit", nil
	}

	return RunGit(repoPath, "commit", "-m", fmt.Sprintf("ATP-%s: apply changes from Hermes", ticketKey))
}
