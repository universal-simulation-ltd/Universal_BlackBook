import type { Article } from './types'

const articles: Article[] = [
  {
    id: 'what-is-a-csv-file',
    title: 'Was ist eine CSV-Datei?',
    summary: 'Die schlichte Textdatei in Tabellenform, mit der BlackBook importiert und exportiert.',
    group: 'Grundlagen',
    body: `CSV steht für „comma-separated values“, also „durch Kommas getrennte Werte“. Es ist so ziemlich die einfachste Art, eine Tabelle zu speichern: eine reine Textdatei, in der jede Zeile eine Tabellenzeile ist und Kommas die Spalten trennen.

Ein winziges Adressbuch als CSV-Datei sieht in einem Texteditor so aus:

- Name,Email,Phone
- Sam Okonkwo,sam@example.com,07700 900123
- Priya Shah,priya@example.com,

Die erste Zeile enthält die Spaltennamen. Jede weitere Zeile ist eine Person. Steht zwischen zwei Kommas nichts, ist dieses Feld leer. Enthält ein Wert selbst ein Komma, wird er in Anführungszeichen gesetzt, damit er nicht für den Beginn einer neuen Spalte gehalten wird.

## Warum das nützlich ist

- **Fast alles kann sie lesen.** Excel, Numbers, Google Sheets und LibreOffice öffnen CSV-Dateien als Tabelle, und die meisten Adressbücher können eine exportieren.
- **Menschen können sie lesen.** Es gibt keine versteckte Formatierung: Sie können die Datei öffnen und genau sehen, was darin steht.
- **Sie bindet Sie nicht.** Ein CSV-Export gehört Ihnen. Sie können ihn behalten, verschieben oder woanders öffnen, mit oder ohne BlackBook.

## Was sie nicht kann

Eine CSV-Datei enthält nur Text. Sie hat keine Bilder, kein Passwort und keine Verschlüsselung. Wer die Datei in die Hände bekommt, kann also jeden Namen, jede Nummer und jede Notiz darin lesen. Bewahren Sie Exporte an einem vertrauenswürdigen Ort auf und löschen Sie Kopien, die Sie nicht mehr brauchen.

## Datumsangaben und Tabellenprogramme

Tabellenprogramme formatieren manchmal um, was sie öffnen, und machen aus einem Geburtstag oder einer langen Telefonnummer etwas anderes. Wenn Sie einen Export in einer Tabelle bearbeiten, bevor Sie ihn wieder importieren, prüfen Sie diese Spalten vor dem Speichern.`,
  },
  {
    id: 'where-your-book-lives',
    title: 'Wo Ihr Adressbuch gespeichert ist',
    summary: 'Auf diesem Gerät, ohne Konto – und was das für Sie bedeutet.',
    group: 'Grundlagen',
    body: `BlackBook speichert Ihr Adressbuch auf dem Gerät, das Sie gerade verwenden. Im Browser liegt es im Speicher, den dieser Browser für diese Website vorsieht; in der App auf dem Telefon liegt es im eigenen Speicher der App. Nichts über die Personen in Ihrem Adressbuch wird irgendwohin gesendet, es sei denn, Sie melden sich an; dadurch wird die Online-Sicherung eingeschaltet.

Sie brauchen kein Konto, um BlackBook zu nutzen. Alles funktioniert auch ohne Anmeldung.

## Was das praktisch bedeutet

- **Jedes Gerät hat sein eigenes Adressbuch.** Personen, die Sie am Laptop hinzufügen, erscheinen nicht von selbst auf dem Telefon. Die Online-Sicherung verbindet sie. Mit einer Sicherungsdatei bringen Sie sie hinüber.
- **Browserdaten löschen kann das Adressbuch löschen.** Wenn Sie Website-Daten oder den Verlauf dieser Website löschen, ein privates Fenster verwenden oder die App deinstallieren, wird das dort gespeicherte Adressbuch entfernt.
- **Die Kontakte Ihres Geräts sind getrennt.** BlackBook fügt dem eingebauten Adressbuch Ihres Telefons nichts hinzu, ändert es nicht und synchronisiert sich nicht damit.

## Eine Kopie behalten

Da das Adressbuch auf Ihrem Gerät womöglich die einzige Kopie ist, lohnt sich eine zweite:

1. Melden Sie sich mit Ihrer Universal ID an. Die verschlüsselte Online-Sicherung startet dann von selbst.
2. Speichern Sie ab und zu eine Sicherungsdatei (in der App auf dem Telefon „Anpassen“, dann „Sicherung & Export“; auf der Website „Aktionen“, dann „Erweitert“, dann „Sicherung & Export“) und bewahren Sie sie sicher auf. Sie enthält alles, auch Ihre Aufgaben, und kann ein Passwort haben.
3. Oder exportieren Sie eine CSV-Datei. Jedes Tabellenprogramm und jedes Adressbuch kann sie lesen, aber Ihre Aufgaben fehlen darin.

## Diese App anpassen

Einstellungen dazu, wie die App auf diesem Gerät aussieht und sich verhält, etwa welche Tabs angezeigt werden, bleiben auf diesem Gerät. Eine Sicherungsdatei enthält sie zwar auch, aber nur „Alles ersetzen“ stellt sie wieder her.`,
  },
  {
    id: 'importing-and-exporting',
    title: 'Personen hinein- und hinausbringen',
    summary: 'Ein Import für Personen, Notizen, Aufgaben und Sicherungen sowie ein CSV-Export.',
    group: 'So funktioniert es',
    body: `## Eine Tür hinein, eine hinaus

Alles, was in BlackBook hineinkommt, läuft über **Importieren**: in der App auf dem Telefon „Anpassen“, dann „Importieren“, auf der Website „Aktionen“, dann „Erweitert“, dann „Importieren“. Dort gibt es fünf Möglichkeiten:

- **Personen** aus einer CSV-Datei und in der App auf dem Telefon aus den eigenen Kontakten Ihres Telefons.
- **Personen aus OneNote**, eine Person für jede Seite. Siehe „Notizen aus OneNote übernehmen“.
- **Notizen** aus Word-Dateien, Webseiten (.html, .htm, .mht), reinem Text oder Markdown. Siehe „Notizen aus OneNote übernehmen“.
- **Aufgaben** aus einer Liste in einer Text-, Markdown-, Tabellen- oder Kalenderdatei (siehe unten).
- **BlackBook-Sicherung wiederherstellen** öffnet eine Sicherungsdatei, die Sie gespeichert haben (siehe „Ihre Sicherungsdatei“).

Alles, was hinausgeht, finden Sie unter **Sicherung & Export**: in der App auf dem Telefon „Anpassen“, dann „Sicherung & Export“, auf der Website „Aktionen“, dann „Erweitert“, dann „Sicherung & Export“. Dort speichern Sie eine Sicherungsdatei und exportieren eine CSV-Datei.

## Exportieren

Der Export speichert Ihr gesamtes Adressbuch als CSV-Datei mit dem heutigen Datum im Namen. Sie enthält je eine Spalte für Name, E-Mail, Schlagwörter, Notizen, Geburtstag, Telefon, Firma sowie dafür, ob der Geburtstag oder die Karte einer Person ausgeblendet ist. Wenn Sie die Datei wieder importieren, sind Ihre Personen also so wie zuvor. Die Datei lässt sich in jedem Tabellenprogramm öffnen. Ihre Aufgaben sind nicht enthalten: Für eine vollständige Kopie speichern Sie stattdessen eine Sicherungsdatei (siehe „Ihre Sicherungsdatei“).

## Eine CSV-Datei importieren

Wählen Sie „Importieren“, dann „Personen“. Sie können eine CSV-Datei importieren, die aus BlackBook oder aus einem anderen Adressbuch exportiert wurde. Sie wählen, ob die Personen aus der Datei Ihrem Adressbuch **hinzugefügt** werden oder ob sie Ihr Adressbuch **ersetzen**.

BlackBook versteht die Spaltennamen, die Google Contacts und Outlook verwenden. Zum Beispiel:

- Eine Spalte „Categories“, „Groups“ oder „Labels“ wird als Schlagwörter gelesen.
- „Mobile“, „Telephone“ oder die nummerierten Telefonspalten von Google werden als Telefonnummer gelesen.
- „Organisation“ und die Organisationsspalte von Google werden als Firma gelesen.

Zeilen ohne Namen und ohne E-Mail-Adresse werden übersprungen.

## Geburtstage in einer Datei

Geburtstage werden als 1990-06-04, 4 June 1990, June 4 oder --06-04 (ein Geburtstag ohne Jahr) angenommen. Ein Datum wie 04/06/1990 wird bewusst abgelehnt: Im Vereinigten Königreich ist das der 4. Juni, in den USA der 6. April, und Raten wäre für die Hälfte der Nutzer falsch.

## Aus den Kontakten Ihres Telefons

In der App auf dem Telefon können Sie eine Person aus den Kontakten Ihres Telefons wählen, um eine neue Karte auszufüllen, oder mit „Importieren“, dann „Personen“ das ganze Telefonbuch auf einmal importieren. Der Gesamtimport überspringt alle, die schon in Ihrem Adressbuch stehen, Sie können ihn also später gefahrlos wiederholen. In Chrome unter Android bietet die Kontaktauswahl des Browsers dasselbe für einen Namen, eine E-Mail-Adresse und eine Nummer.

BlackBook liest die Kontakte Ihres Telefons nur, wenn Sie es darum bitten, und schreibt nie etwas zurück. Die Notiz auf der Kontaktkarte Ihres Telefons wird nicht übernommen.

## Aufgaben importieren

Wählen Sie „Importieren“, dann „Aufgaben“, um eine Liste zu übernehmen, die Sie schon anderswo führen. Sie können mehrere Dateien auf einmal wählen, und jede Datei wird auf Ihrem Gerät gelesen; nichts wird hochgeladen.

- **Text und Markdown (.txt, .md).** Eine Aufgabe pro Zeile. Aufzählungszeichen und Nummern fallen weg, ein angehaktes Kästchen ([x]) kommt als erledigt an, und eingerückte Zeilen unter einer Aufgabe werden zu ihren Details. Markdown-Überschriften sind Abschnittsnamen, keine Aufgaben, und werden ausgelassen.
- **Tabellen (.csv, .tsv).** Die Spalten werden nach ihrem Namen gelesen: Title, Task oder Content für die Aufgabe, Notes oder Description für ihre Details, Due oder Deadline für ihr Datum und Done, Completed oder Status dafür, ob sie erledigt ist. Der Export von Todoist funktioniert so, wie er ist; seine Abschnitte werden ausgelassen.
- **Kalenderdateien (.ics).** Die Aufgaben in der Datei, mit ihren Details, Fälligkeitsdaten und ob sie erledigt waren.

Fälligkeitsdaten wie 2026-10-25 oder 25 October 2026 werden gelesen. Ein Datum wie 04/06/2026 wird bewusst ausgelassen, wie bei Geburtstagen: Die Aufgabe kommt trotzdem an, nur ohne Datum.

Sie sehen, was gefunden wurde, bevor etwas hinzugefügt wird, und können jeden Eintrag wegwischen. Der Import schaltet den Tab „Aufgaben“ ein, damit Sie sehen, was angekommen ist.`,
  },
  {
    id: 'tags-lists-and-hiding',
    title: 'Schlagwörter, E-Mail-Listen und ausgeblendete Personen',
    summary: 'Möglichkeiten, Ihr Adressbuch zu ordnen, ohne jemanden zu löschen.',
    group: 'So funktioniert es',
    body: `## Schlagwörter

Schlagwörter sind Ihre eigenen Bezeichnungen, etwa Familie, Arbeit oder Buchclub. Ein neues Adressbuch hat keine, denn wie Sie Menschen einordnen, entscheiden Sie. Sie können beliebig viele anlegen, jedem eine Farbe geben und eine Person unter so viele Schlagwörter setzen, wie passen. Der Filter zeigt alle, die mindestens eines der gewählten Schlagwörter haben.

## E-Mail-Listen

Wenn Sie den Tab Verteiler einblenden (sein Auge unter Reihenfolge der Tabs in **Diese App anpassen**), können Sie Gruppen von Personen führen, denen Sie gemeinsam schreiben. Eine Liste ist eine Art Schlagwort. Wenn Sie eine Liste kopieren, erhalten Sie eine Zeile mit Namen und Adressen, die Sie direkt in das An-Feld von Gmail, Outlook oder Apple Mail einfügen können. Personen ohne E-Mail-Adresse werden ausgelassen, und eine doppelte Adresse erscheint nur einmal.

## Jemanden aus der Liste ausblenden

Wischen Sie auf dem Telefon eine Karte nach rechts oder verwenden Sie die runde Schaltfläche in ihrer Ecke, um jemanden aus der Hauptliste zu nehmen. Die Person ist beim Durchblättern ausgeblendet, nie bei der Suche: Tippen Sie ihren Namen ein, und sie erscheint abgeblendet, mit derselben Schaltfläche, um sie zurückzuholen. Eine Schublade am Ende der Liste zeigt alle Ausgeblendeten.

## Eine Geburtstagserinnerung ausblenden

Die Geburtstagsansicht zeigt alle Personen mit eingetragenem Geburtstag, den nächsten zuerst. Sie können eine Person aus dieser Ansicht ausblenden, ohne das Datum zu löschen. Jemanden aus der Hauptliste auszublenden und seinen Geburtstag auszublenden, sind zwei getrennte Entscheidungen.

## Löschen

Beim Löschen wird immer zuerst nachgefragt und genannt, wer gelöscht wird. Auf dem Telefon legt das Wischen einer Karte nach links nur die Schaltfläche zum Löschen frei; die Geste allein löscht nichts. Sie können auch mehrere Personen auswählen, um sie gemeinsam zu löschen, zu verschlagworten oder auszublenden.`,
  },
  {
    id: 'the-pin-lock',
    title: 'Was die PIN-Sperre tut und was nicht',
    summary: 'Eine vierstellige Sperre für die App, keine Verschlüsselung des Adressbuchs.',
    group: 'Datenschutz und Sicherheit',
    body: `Sie können eine vierstellige PIN festlegen, nach der BlackBook bei jedem Start auf diesem Gerät fragt: nachdem es geschlossen oder die Seite neu geladen wurde. Wenn Sie aus einer anderen App zurückwechseln, wird nicht erneut gefragt. Sie soll jemanden fernhalten, der Ihr Telefon oder Ihren Laptop in die Hand nimmt.

## Was sie schützt

- Niemand kann die App auf diesem Gerät ohne die PIN öffnen.
- Nach fünf falschen Versuchen hintereinander lässt Sie das Tastenfeld warten, bevor Sie es erneut versuchen können, und die Wartezeit verdoppelt sich jedes Mal.
- Ihre PIN selbst wird nie gespeichert. BlackBook bewahrt nur einen unkenntlich gemachten Fingerabdruck davon auf, dessen Prüfung absichtlich langsam ist. Das macht Raten aufwendig.
- Die Sperre gehört nur zu diesem Gerät und wird nie hochgeladen.

## Was sie nicht tut

Die PIN sperrt die App, nicht die Daten. Ihr Adressbuch liegt weiterhin genau so im Speicher des Geräts wie zuvor. Sie ersetzt also nicht die Bildschirmsperre und den Code Ihres Geräts. Vier Ziffern ergeben nur 10.000 Kombinationen – viel zu wenig für einen sicheren Schlüssel.

## Wenn Sie Ihre PIN vergessen

Niemand kann Ihnen Ihre PIN nennen oder die Sperre für Sie aufheben. Der einzige Weg an einer vergessenen PIN vorbei ist die Schaltfläche „Forgotten your PIN?“ auf dem Sperrbildschirm. Sie **löscht das Adressbuch auf diesem Gerät** und beginnt neu, ohne Sperre. Genau deshalb ist sie sicher: Ein Fremder könnte die App leeren, aber nie lesen.

Wenn Sie die verschlüsselte Online-Sicherung nutzen, ist eine vergessene PIN nur lästig: Melden Sie sich erneut an (und geben Sie Ihre Passphrase für die Sicherung ein, falls Sie eine hinzugefügt haben), und Ihr Adressbuch ist wieder da. Wenn Sie eine Sicherungsdatei haben, ist eine vergessene PIN nur lästig: Wählen Sie nach dem Zurücksetzen „Importieren“, dann „BlackBook-Sicherung wiederherstellen“, wählen Sie die Datei, und Ihr Adressbuch ist wieder da. Ohne Sicherung gibt es nichts wiederherzustellen. Speichern Sie also eine Sicherung, bevor Sie eine PIN festlegen.`,
  },
  {
    id: 'encrypted-online-backup',
    title: 'Die verschlüsselte Online-Sicherung',
    summary: 'Wie Ihr Adressbuch verschlüsselt wird, bevor es das Gerät verlässt, wer den Schlüssel hat und was eine Passphrase hinzufügt.',
    group: 'Datenschutz und Sicherheit',
    body: `Die Online-Sicherung ist freiwillig und braucht eine Universal ID. Mit der Anmeldung wird sie eingeschaltet (in der App auf dem Telefon melden Sie sich unter „Anpassen“, dann „Konto“ an). Ab dann speichert BlackBook eine Kopie Ihres Adressbuchs auf den Servern von UNI·SIM. So übersteht es den Verlust eines Geräts und öffnet sich auf jedem Gerät, auf dem Sie sich anmelden. Die Einstellungen der Sicherung finden Sie unter „Online-Sicherung“: in der App auf dem Telefon „Anpassen“, dann „Konto“, dann „Online-Sicherung“, auf der Website „Aktionen“, dann „Erweitert“, dann „Online-Sicherung“.

## Verschlüsselt, bevor es losgeht

Ihr Adressbuch wird auf Ihrem Gerät verschlüsselt, bevor irgendetwas gesendet wird, mit **AES-GCM und einem 256-Bit-Schlüssel**, einem weit verbreiteten Standard. Wer die Online-Kopie lesen kann, hängt davon ab, wo dieser Schlüssel liegt – und das entscheiden Sie.

## Ohne Passphrase (die Voreinstellung)

Der Schlüssel ist ein zufälliger und liegt bei Ihrem Konto auf den Servern von UNI·SIM. Deshalb kann ein neues Gerät Ihr Adressbuch allein durch die Anmeldung öffnen. Nur Ihr eigenes Konto kann ihn abrufen, aber UNI·SIM **könnte** die Online-Kopie technisch lesen, wie bei den meisten Apps, die synchronisieren.

## Mit einer Passphrase

Setzen Sie beim Einschalten der Sicherung das Häkchen bei „Mit einer Passphrase schützen“ oder wählen Sie später unter „Online-Sicherung“ „Passphrase hinzufügen“. Dann kann niemand außer Ihnen die Online-Kopie lesen, auch UNI·SIM nicht.

- Der Schlüssel wird mit PBKDF2 und SHA-256 in 600.000 Durchläufen aus Ihrer Passphrase abgeleitet, was jeden Rateversuch langsam und teuer macht, und der Schlüssel wird vom Server entfernt.
- Ihre Passphrase verlässt nie Ihr Gerät. Sie ist **nicht** das Passwort Ihrer Universal ID, und eine Änderung dieses Passworts wirkt sich nicht auf sie aus.
- Jedes Ihrer anderen Geräte fragt einmal danach.

Das ist wichtig, weil sich die Menschen in Ihrem Adressbuch nirgends angemeldet haben. Ihre Namen, Adressen und Ihre privaten Notizen über sie verdienen dieselbe Sorgfalt wie Ihre eigenen Daten.

## Mit Passphrase gibt es keine Wiederherstellung

UNI·SIM besitzt dann keine Kopie Ihres Schlüssels und kann Ihre Passphrase nicht zurücksetzen. Wenn Sie sie vergessen, kann niemand die Online-Kopie öffnen. Das Adressbuch auf Ihrem Gerät ist davon nicht betroffen – deshalb ist die Online-Kopie eine Sicherung und nicht die Hauptkopie.

## Ein Gerät merken

Mit einer Passphrase können Sie ein Gerät den Schlüssel merken lassen, damit Sie die Passphrase nicht jedes Mal eingeben müssen. Der Schlüssel wird so gespeichert, dass die App ihn verwenden, aber nicht auslesen kann. Abmelden oder „Dieses Gerät vergessen“ entfernt ihn.

## Ändern oder löschen

Zum Ändern der Passphrase oder für „Passphrase entfernen“ brauchen Sie die aktuelle, auch auf einem Gerät, das sie sich merkt. Die Sicherung wird dann in einem Schritt neu verschlüsselt. Wenn Sie sie entfernen, liegt wieder ein zufälliger Schlüssel bei Ihrem Konto, und Ihre Geräte öffnen die Online-Kopie allein durch die Anmeldung. „Ausschalten und Online-Kopie löschen“ löscht die Online-Kopie vollständig, lässt das Adressbuch auf Ihrem Gerät, wie es ist, und sorgt dafür, dass eine erneute Anmeldung auf diesem Gerät die Sicherung nicht wieder einschaltet. Wenn Sie Ihre Universal ID löschen, wird die Online-Kopie mitgelöscht.

Die Sicherung ist auf etwa 2 MB verschlüsselte Daten begrenzt, das sind viele Tausend Personen. Meist sind sehr lange Notizen der Grund, wenn ein Adressbuch diese Grenze erreicht.`,
  },
  {
    id: 'backup-file',
    title: 'Ihre Sicherungsdatei',
    summary: 'Eine Datei mit allem aus Ihrem Adressbuch, ein optionales Passwort und wie Sie sie wieder öffnen.',
    group: 'Datenschutz und Sicherheit',
    body: `Eine Sicherungsdatei ist eine vollständige Kopie Ihres Adressbuchs in einer einzigen Datei. Um eine zu speichern, öffnen Sie „Sicherung & Export“ (in der App auf dem Telefon „Anpassen“, dann „Sicherung & Export“; auf der Website „Aktionen“, dann „Erweitert“, dann „Sicherung & Export“) und wählen Sie „Sicherung erstellen“. Auf dem Telefon öffnet sich das Teilen-Menü, sodass Sie die Datei in „Dateien“, in einem Cloud-Speicher oder in einer E-Mail an sich selbst ablegen können; im Browser wird sie heruntergeladen.

## Was sie enthält

- Jede Person mit allen Feldern: Name, E-Mail, Telefon, Firma, Adresse, Geburtstag, Notizen, Schlagwörter, wer angeheftet und wer ausgeblendet ist.
- Ihre Schlagwörter und E-Mail-Listen.
- Ihre Aufgabenliste.
- Ihre Einstellungen unter „Diese App anpassen“ und die Ansicht, mit der die Liste öffnet.

Ihre PIN ist nicht enthalten. Die PIN gehört zum Gerät.

## Mit einem Passwort schützen

Ihr Adressbuch handelt von anderen Menschen, die sich nirgends angemeldet haben. Deshalb können Sie die Datei mit einem Passwort sperren. Eine neue Sicherung fragt nach einem Passwort. Setzen Sie das Häkchen bei „Ohne Passwort exportieren“ nur, wenn Sie eine unverschlüsselte Datei möchten.

- Die Datei wird mit **AES-GCM und einem 256-Bit-Schlüssel** verschlüsselt, einem weit verbreiteten Standard.
- Der Schlüssel wird aus Ihrem Passwort mit PBKDF2, SHA-256 und 600.000 Durchläufen abgeleitet. Das macht jeden Rateversuch langsam und teuer.
- Das Passwort wird nie gespeichert oder irgendwohin gesendet. Ohne es kann niemand die Datei öffnen, auch UNI·SIM nicht, und es lässt sich nicht zurücksetzen.

Ohne Passwort ist die Datei reiner Text, wie ein CSV-Export: Wer sie in die Hände bekommt, kann sie lesen.

## Eine Sicherung öffnen

Wählen Sie „Importieren“, dann „BlackBook-Sicherung wiederherstellen“ (in der App auf dem Telefon „Anpassen“, dann „Importieren“; auf der Website „Aktionen“, dann „Erweitert“, dann „Importieren“). Wählen Sie „Sicherung öffnen“ und dann die Datei, oder ziehen Sie sie im Browser in das Fenster. Hat sie ein Passwort, werden Sie danach gefragt. Wählen Sie dann:

- **Zum Vorhandenen hinzufügen.** Alles, was schon auf diesem Gerät ist, bleibt. Personen und Aufgaben aus der Datei werden hinzugefügt, und ist etwas in beiden vorhanden, bleibt die zuletzt bearbeitete Fassung. Wer hier schon mit demselben Namen und derselben E-Mail-Adresse oder Telefonnummer steht, wird nicht doppelt hinzugefügt, und Schlagwörter mit gleichem Namen werden zu einem.
- **Alles ersetzen.** Das Adressbuch auf diesem Gerät wird nach Ihrer Bestätigung durch das aus der Datei ersetzt.

BlackBook prüft jedes Feld einer Datei, bevor es sie verwendet. Eine beschädigte oder bearbeitete Datei kann die App also nicht durcheinanderbringen.`,
  },
  {
    id: 'using-two-devices',
    title: 'BlackBook auf mehreren Geräten nutzen',
    summary: 'Zusammenführen bei der Anmeldung, automatisches Speichern und was passiert, wenn zwei Geräte sich widersprechen.',
    group: 'Datenschutz und Sicherheit',
    body: `Mit eingeschalteter Online-Sicherung können Sie dasselbe Adressbuch auf Telefon, Tablet und Computer öffnen. Jedes Gerät hat seine eigene Kopie, und die Online-Sicherung hält sie auf demselben Stand.

## Auf einem neuen Gerät anmelden

1. Melden Sie sich mit Ihrer Universal ID an (in der App auf dem Telefon unter „Anpassen“, dann „Konto“).
2. Wenn Sie die Sicherung mit einer Passphrase geschützt haben, geben Sie sie ein. Ohne Passphrase genügt die Anmeldung.
3. Hat dieses Gerät schon eigene Personen oder Aufgaben, etwa solche, die Sie vor der Anmeldung hinzugefügt haben, führt BlackBook sie in die Online-Kopie zusammen und speichert diese sofort. Sie müssen nichts auswählen.

Beim Zusammenführen ist die Online-Kopie die Grundlage, und die Personen dieses Geräts werden ergänzt. Wer schon vorhanden ist – als dieselbe Karte oder mit demselben Namen und derselben E-Mail-Adresse oder Telefonnummer –, wird nicht doppelt hinzugefügt. Schlagwörter mit gleichem Namen werden zu einem. Zusammenführen fügt immer nur hinzu: Jemand, den Sie auf einem anderen Gerät gelöscht haben, kann also von einem Gerät zurückkommen, auf dem er noch steht. Um stattdessen die Online-Kopie genau so zu übernehmen, wie sie ist, öffnen Sie „Online-Sicherung“ (in der App auf dem Telefon „Anpassen“, dann „Konto“, dann „Online-Sicherung“; auf der Website „Aktionen“, dann „Erweitert“, dann „Online-Sicherung“) und wählen Sie „Online-Kopie abrufen“.

## Speichern

Solange die Sicherung eingeschaltet ist, wird jede Änderung wenige Sekunden danach verschlüsselt und online gespeichert. Der Synchronisierungshinweis neben dem Titel zeigt, dass gerade gespeichert wird. Wenn Sie BlackBook auf einem anderen Gerät öffnen, holt es die neuere Kopie.

## Wenn zwei Geräte sich widersprechen

Die Online-Kopie wird als ganzes Adressbuch gespeichert. Haben zwei Geräte das Adressbuch seit dem letzten Speichern beide geändert, entscheidet BlackBook nicht stillschweigend. Es hält an und fragt, welche Version bleiben soll: die neuere Online-Kopie oder die dieses Geräts. Die andere wird ersetzt. Exportieren Sie im Zweifel vorher eine CSV-Datei.

## Nach einer Änderung der Passphrase

Wenn Sie auf einem Gerät eine Passphrase hinzufügen oder sie ändern, hören Ihre anderen Geräte auf zu speichern und fragen einmal danach. Auf ihnen geht nichts verloren, und beim Entsperren bieten sie an, ihre Personen wieder zusammenzuführen. Ein Gerät mit dem alten Schlüssel kann die Änderung nicht überschreiben. Wenn Sie die Passphrase entfernen, öffnen Ihre anderen Geräte die Online-Kopie wieder von selbst.

## Ihr Adressbuch ohne Konto umziehen

1. Speichern Sie auf dem Gerät, auf dem Ihr Adressbuch ist, unter „Sicherung & Export“ eine Sicherungsdatei. Ein Passwort ist sinnvoll, wenn die Datei per E-Mail oder über einen Cloud-Speicher reist.
2. Bringen Sie die Datei auf das andere Gerät, zum Beispiel per AirDrop, Cloud-Speicher oder E-Mail.
3. Öffnen Sie auf dem anderen Gerät BlackBook, wählen Sie „Importieren“, dann „BlackBook-Sicherung wiederherstellen“, und dann die Datei.

Ist das andere Gerät neu, wählen Sie „Alles ersetzen“. Hat es schon eigene Personen, wählen Sie „Zum Vorhandenen hinzufügen“, und die beiden Adressbücher werden zusammengeführt.`,
  },
  {
    id: 'notes-from-onenote',
    title: "Notizen aus OneNote übernehmen",
    summary: "Seiten aus OneNote exportieren und als Notizen importieren – oder als Personen mit je einer Seite.",
    group: "So funktioniert es",
    body: `BlackBook kann ein OneNote-Notizbuch nicht selbst öffnen, liest aber die Dateien, die OneNote exportiert. Alles wird auf Ihrem Gerät gelesen; nichts wird hochgeladen.

## OneNote für Windows

1. Öffnen Sie die Seite oder den Abschnitt, den Sie übernehmen möchten.
2. Wählen Sie **Datei** ▸ **Exportieren**.
3. Wählen Sie unter **Aktuelles exportieren** **Seite** oder **Abschnitt**.
4. Wählen Sie unter **Format auswählen** **Word-Dokument** (.docx) oder, wenn Word nicht angeboten wird, **Webseite in einer Datei** (.mht).
5. Wählen Sie **Exportieren** und speichern Sie die Datei.

Ein ganzes Notizbuch lässt sich nicht als Word-Datei exportieren: Exportieren Sie es Abschnitt für Abschnitt.

## OneNote auf dem Mac oder im Web

Laut Microsoft können OneNote für Mac und OneNote für das Web noch keine Seiten exportieren. Öffnen Sie das Notizbuch in OneNote für Windows (im Web: **Bearbeitung** ▸ **In Desktop-App öffnen**) oder kopieren Sie eine Seite nach der anderen: alles auf der Seite markieren, kopieren, in ein Text- oder Word-Dokument einfügen und dieses speichern.

## In BlackBook importieren

Wählen Sie **Importieren** ▸ **Notizen**: In der App auf dem Telefon finden Sie „Importieren“ unter **Anpassen**, auf der Website unter **Aktionen** ▸ **Erweitert**. Sie können mehrere Dateien auf einmal wählen: Word (.docx), Webseiten (.html, .htm, .mht), reiner Text (.txt) und Markdown (.md).

- Eine Word-Datei mit mehreren OneNote-Seiten wird zu einer Notiz pro Seite, getrennt an jedem Seitentitel.
- Der Titel jeder Notiz ist der Seitentitel, sonst die erste Überschrift, sonst der Dateiname.
- Der Text kommt als reiner Text: Absätze und Listen bleiben erhalten, Formatierung, Bilder, Zeichnungen und Anhänge nicht.
- Hat OneNote das Datum der Seite unter den Titel geschrieben, wird es zum Datum der Notiz.

Sie sehen, was gefunden wurde, bevor etwas hinzugefügt wird, und können jeden Eintrag wegwischen. Der Import schaltet den Tab „Notizen“ ein.

## Eine Seite pro Person

Wenn Sie für jede Person eine eigene Seite führen, etwa in einem Abschnitt „Personen“, wählen Sie stattdessen **Importieren** ▸ **Personen aus OneNote**. Jede Seite wird zu einer Person unter „Personen“:

- Der Seitentitel ist ihr Name, und der Text der Seite kommt in ihre Notizen.
- Das Datum, das OneNote unter den Titel schreibt, wird zum Tag, an dem sie hinzugefügt wurde.
- Wer mit diesem Namen schon in Ihrem Adressbuch steht, behält, was er hat, und die Seite wird unter seinen Notizen angefügt. Dieselbe Seite noch einmal zu importieren fügt nichts hinzu.

Bevor etwas hinzugefügt wird, sehen Sie jede Seite und können alle wegwischen, die nicht von einer Person handeln. Außerdem wählen Sie, wie sie mit Schlagwörtern versehen werden:

- **Nach Abschnitt**: Alle aus der Datei eines Abschnitts erhalten dessen Namen als Schlagwort; exportieren Sie den Abschnitt „People - James“, erhalten sie das Schlagwort „People - James“. Dafür muss die Datei den Namen behalten, den OneNote ihr gegeben hat.
- **Ein Schlagwort für alle**: Geben Sie ein Schlagwort ein, neu oder eines, das Sie schon haben.
- **Kein Schlagwort**.`,
  },
]

export default articles
