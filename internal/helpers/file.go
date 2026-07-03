package helpers

import (
	"os"
	"path/filepath"
)

func ReadContextFile(repoPath, relPath string) string {
	data, err := os.ReadFile(filepath.Join(repoPath, relPath))
	if err != nil {
		return ""
	}
	return string(data)
}
