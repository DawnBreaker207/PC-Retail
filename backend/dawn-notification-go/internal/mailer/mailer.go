package mailer

import (
	"bytes"
	"context"
	"crypto/tls"
	"fmt"
	"mime"
	"net"
	"net/smtp"
)

type Mailer struct {
	host string
	port int
	user string
	pass string
	from string
}

func New(host string, port int, user, pass, from string) *Mailer {
	return &Mailer{host: host, port: port, user: user, pass: pass, from: from}
}

// SendHTML dispatches an HTML email.
// AGENTS.md Rule 3: this function MUST be called outside any database transaction.
// The caller (notification_service.go) commits the PENDING record first, then calls this,
// then opens a new short transaction to update the status to SENT or FAILED.
func (m *Mailer) SendHTML(_ context.Context, to, subject, htmlBody string) error {
	if to == "" {
		return fmt.Errorf("recipient email is empty")
	}

	encodedSubject := mime.QEncoding.Encode("utf-8", subject)
	var buf bytes.Buffer
	fmt.Fprintf(&buf, "From: %s\r\n", m.from)
	fmt.Fprintf(&buf, "To: %s\r\n", to)
	fmt.Fprintf(&buf, "Subject: %s\r\n", encodedSubject)
	fmt.Fprintf(&buf, "MIME-Version: 1.0\r\n")
	fmt.Fprintf(&buf, "Content-Type: text/html; charset=\"utf-8\"\r\n")
	fmt.Fprintf(&buf, "\r\n")
	buf.WriteString(htmlBody)

	addr := net.JoinHostPort(m.host, fmt.Sprintf("%d", m.port))
	tlsCfg := &tls.Config{ServerName: m.host, InsecureSkipVerify: false}

	conn, err := tls.Dial("tcp", addr, tlsCfg)
	if err != nil {
		// Fall back to plain SMTP with STARTTLS (port 587 / local dev).
		return m.sendPlain(addr, to, buf.Bytes())
	}

	client, err := smtp.NewClient(conn, m.host)
	if err != nil {
		return fmt.Errorf("smtp client: %w", err)
	}
	defer client.Quit() //nolint:errcheck

	if err := client.Auth(smtp.PlainAuth("", m.user, m.pass, m.host)); err != nil {
		return fmt.Errorf("smtp auth: %w", err)
	}
	if err := client.Mail(m.from); err != nil {
		return fmt.Errorf("smtp MAIL FROM: %w", err)
	}
	if err := client.Rcpt(to); err != nil {
		return fmt.Errorf("smtp RCPT TO: %w", err)
	}
	w, err := client.Data()
	if err != nil {
		return fmt.Errorf("smtp DATA: %w", err)
	}
	if _, err = w.Write(buf.Bytes()); err != nil {
		return fmt.Errorf("smtp write: %w", err)
	}
	return w.Close()
}

func (m *Mailer) sendPlain(addr, to string, msg []byte) error {
	auth := smtp.PlainAuth("", m.user, m.pass, m.host)
	if err := smtp.SendMail(addr, auth, m.from, []string{to}, msg); err != nil {
		return fmt.Errorf("smtp send to %s: %w", to, err)
	}
	return nil
}
