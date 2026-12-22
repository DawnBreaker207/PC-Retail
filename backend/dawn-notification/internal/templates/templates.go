package templates

import (
	"bytes"
	"embed"
	"fmt"
	"html/template"
)

//go:embed *.html
var templateFS embed.FS

type Engine struct {
	tpl *template.Template
}

func New() (*Engine, error) {
	tpl, err := template.New("").ParseFS(templateFS, "*.html")
	if err != nil {
		return nil, fmt.Errorf("parse email templates: %w", err)
	}
	return &Engine{tpl: tpl}, nil
}

// Render executes the named template with the given variables.
// Falls back to a plain-text summary if the template is not found.
func (e *Engine) Render(templateID string, vars map[string]any) (string, error) {
	name := templateID + ".html"
	t := e.tpl.Lookup(name)
	if t == nil {
		return fallback(templateID, vars), nil
	}
	var buf bytes.Buffer
	if err := t.Execute(&buf, vars); err != nil {
		return fallback(templateID, vars), nil
	}
	return buf.String(), nil
}

func fallback(templateID string, vars map[string]any) string {
	var buf bytes.Buffer
	fmt.Fprintf(&buf, "<p><strong>Notification: %s</strong></p><ul>", template.HTMLEscapeString(templateID))
	for k, v := range vars {
		fmt.Fprintf(&buf, "<li>%s: %v</li>", template.HTMLEscapeString(k), v)
	}
	buf.WriteString("</ul>")
	return buf.String()
}
