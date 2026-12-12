// The optional desktop launcher serves only the public static build on loopback.
package main

import (
	"flag"
	"fmt"
	"io/fs"
	"log"
	"mime"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

const address = "127.0.0.1:18765"
const base = "/SmartBook/"

func main() {
	noBrowser := flag.Bool("no-browser", false, "start without opening the default browser")
	flag.Parse()

	program, err := os.Executable()
	if err != nil {
		log.Fatal(err)
	}
	dir := filepath.Dir(program)
	dist := filepath.Join(dir, "..", "dist")
	if _, err := os.Stat(filepath.Join(dist, "index.html")); err != nil {
		log.Fatal("Extract the entire archive and keep the Local and dist folders together.")
	}
	_ = mime.AddExtensionType(".mjs", "text/javascript")
	_ = mime.AddExtensionType(".js", "text/javascript")
	_ = mime.AddExtensionType(".webmanifest", "application/manifest+json")
	_ = mime.AddExtensionType(".gz", "application/gzip")
	root, err := os.OpenRoot(dist)
	if err != nil {
		log.Fatal(err)
	}
	defer root.Close()
	listener, err := net.Listen("tcp4", address)
	if err != nil {
		log.Fatal("Could not start SmartBook on ", address, ". If it is already running, open http://", address, base)
	}

	server := http.Server{
		ReadHeaderTimeout: 5 * time.Second,
		IdleTimeout:       45 * time.Second,
		Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if r.Host != address {
				http.Error(w, "Forbidden", http.StatusForbidden)
				return
			}
			if r.Method != http.MethodGet && r.Method != http.MethodHead {
				http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
				return
			}
			if r.URL.Path == "/" {
				http.Redirect(w, r, base, http.StatusFound)
				return
			}
			if !strings.HasPrefix(r.URL.Path, base) {
				http.NotFound(w, r)
				return
			}
			suffix := strings.TrimPrefix(r.URL.Path, base)
			if suffix == "" {
				suffix = "index.html"
			}
			if !fs.ValidPath(suffix) || !publicFile(suffix) {
				http.NotFound(w, r)
				return
			}
			file, err := root.Open(suffix)
			if err != nil {
				http.NotFound(w, r)
				return
			}
			defer file.Close()
			info, err := file.Stat()
			if err != nil || !info.Mode().IsRegular() {
				http.NotFound(w, r)
				return
			}
			w.Header().Set("X-Content-Type-Options", "nosniff")
			w.Header().Set("Cache-Control", "no-cache")
			http.ServeContent(w, r, info.Name(), info.ModTime(), file)
		}),
	}
	url := "http://" + address + base
	fmt.Println("SmartBook  ·  " + url)
	fmt.Println("Keep this window open while studying. Press Ctrl+C to stop.")
	if !*noBrowser {
		go openBrowser(url)
	}
	if err := server.Serve(listener); err != nil && err != http.ErrServerClosed {
		log.Fatal(err)
	}
}

func publicFile(name string) bool {
	switch strings.ToLower(filepath.Ext(name)) {
	case ".js", ".mjs", ".css", ".webmanifest", ".ttf", ".png", ".gz", ".html":
		return true
	}
	dir, file := filepath.ToSlash(filepath.Dir(name)), filepath.Base(name)
	return (dir == "assets" || dir == "vendor") && strings.HasPrefix(file, "LICENSE-")
}

func openBrowser(url string) {
	var command *exec.Cmd
	switch runtime.GOOS {
	case "windows":
		command = exec.Command("rundll32", "url.dll,FileProtocolHandler", url)
	case "darwin":
		command = exec.Command("open", url)
	default:
		command = exec.Command("xdg-open", url)
	}
	if err := command.Run(); err != nil {
		fmt.Println("Open this address in your browser: " + url)
	}
}
