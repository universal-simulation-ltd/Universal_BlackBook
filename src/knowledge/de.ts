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
- **Menschen können sie lesen.** Es gibt keine versteckte Formatierung: Du kannst die Datei öffnen und genau sehen, was darin steht.
- **Sie bindet dich nicht.** Ein CSV-Export gehört dir. Du kannst ihn behalten, verschieben oder woanders öffnen, mit oder ohne BlackBook.

## Was sie nicht kann

Eine CSV-Datei enthält nur Text. Sie hat keine Bilder, kein Passwort und keine Verschlüsselung. Wer die Datei in die Hände bekommt, kann also jeden Namen, jede Nummer und jede Notiz darin lesen. Bewahre Exporte an einem vertrauenswürdigen Ort auf und lösche Kopien, die du nicht mehr brauchst.

## Datumsangaben und Tabellenprogramme

Tabellenprogramme formatieren manchmal um, was sie öffnen, und machen aus einem Geburtstag oder einer langen Telefonnummer etwas anderes. Wenn du einen Export in einer Tabelle bearbeitest, bevor du ihn wieder importierst, prüfe diese Spalten vor dem Speichern.`,
  },
  {
    id: 'where-your-book-lives',
    title: 'Wo dein Adressbuch gespeichert ist',
    summary: 'Auf diesem Gerät, ohne Konto – und was das für dich bedeutet.',
    group: 'Grundlagen',
    body: `BlackBook speichert dein Adressbuch auf dem Gerät, das du gerade verwendest. Im Browser liegt es im Speicher, den dieser Browser für diese Website vorsieht; in der App auf dem Telefon liegt es im eigenen Speicher der App. Nichts über die Personen in deinem Adressbuch wird irgendwohin gesendet, es sei denn, du meldest dich an; dadurch wird die Online-Sicherung eingeschaltet.

Du brauchst kein Konto, um BlackBook zu nutzen. Alles funktioniert auch ohne Anmeldung.

## Was das praktisch bedeutet

- **Jedes Gerät hat sein eigenes Adressbuch.** Personen, die du am Laptop hinzufügst, erscheinen nicht von selbst auf dem Telefon. Die Online-Sicherung verbindet sie. Mit einer Sicherungsdatei bringst du sie hinüber.
- **Browserdaten löschen kann das Adressbuch löschen.** Wenn du Website-Daten oder den Verlauf dieser Website löschst, ein privates Fenster verwendest oder die App deinstallierst, wird das dort gespeicherte Adressbuch entfernt.
- **Die Kontakte deines Geräts sind getrennt.** BlackBook fügt dem eingebauten Adressbuch deines Telefons nichts hinzu, ändert es nicht und synchronisiert sich nicht damit.

## Eine Kopie behalten

Da das Adressbuch auf deinem Gerät womöglich die einzige Kopie ist, lohnt sich eine zweite:

1. Melde dich mit deiner Universal ID an. Die verschlüsselte Online-Sicherung startet dann von selbst.
2. Speichere ab und zu eine Sicherungsdatei (in der App auf dem Telefon „Anpassen“, dann „Sicherung & Export“; auf der Website „Aktionen“, dann „Erweitert“, dann „Sicherung & Export“) und bewahre sie sicher auf. Sie enthält alles, auch deine Aufgaben, und kann ein Passwort haben.
3. Oder exportiere eine CSV-Datei. Jedes Tabellenprogramm und jedes Adressbuch kann sie lesen, aber deine Aufgaben fehlen darin.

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

- **Personen** aus einer CSV- oder vCard-Datei und in der App auf dem Telefon aus den eigenen Kontakten deines Telefons.
- **Personen aus OneNote**, eine Person für jede Seite. Siehe „Notizen aus OneNote übernehmen“.
- **Notizen** aus Word-Dateien, Webseiten (.html, .htm, .mht), reinem Text oder Markdown. Siehe „Notizen aus OneNote übernehmen“.
- **Aufgaben** aus einer Liste in einer Text-, Markdown-, Tabellen- oder Kalenderdatei (siehe unten).
- **BlackBook-Sicherung wiederherstellen** öffnet eine Sicherungsdatei, die du gespeichert hast (siehe „Deine Sicherungsdatei“).

Alles, was hinausgeht, findest du unter **Sicherung & Export**: in der App auf dem Telefon „Anpassen“, dann „Sicherung & Export“, auf der Website „Aktionen“, dann „Erweitert“, dann „Sicherung & Export“. Dort speicherst du eine Sicherungsdatei.

## Exportieren

Um Personen in ein anderes Programm mitzunehmen, exportierst du sie direkt aus der Liste. Mit eingeschalteten E-Mail-Listen (Diese App anpassen) stehen **CSV exportieren** und **vCard exportieren** über der Liste und speichern die angezeigten Personen. Wenn du Personen auswählst, gibt es außerdem **vCard**, nur für die ausgewählten.

- Eine **CSV**-Datei lässt sich in jedem Tabellenprogramm öffnen. Sie hat Spalten für Name, E-Mail, Schlagwörter, Notizen, Geburtstag, Telefon, Firma, Adresse sowie dafür, ob der Geburtstag oder die Karte einer Person ausgeblendet ist.
- Eine **vCard**-Datei (.vcf) ist das, womit Telefone und E-Mail-Programme Kontakte übernehmen.

Beide enthalten deine Aufgaben nicht: Für eine vollständige Kopie speichere stattdessen eine Sicherungsdatei (siehe „Deine Sicherungsdatei“).

In der Sortierung nach Geburtstagen speichert **In den Kalender** eine Kalenderdatei (.ics), in der sich jeder Geburtstag jährlich wiederholt.

## Eine CSV- oder vCard-Datei importieren

Wähle „Importieren“, dann „Personen“. Du kannst eine CSV- oder vCard-Datei (.vcf) importieren, die aus BlackBook oder aus einem anderen Adressbuch exportiert wurde. Du wählst, ob die Personen aus der Datei deinem Adressbuch **hinzugefügt** werden oder ob sie dein Adressbuch **ersetzen**.

BlackBook versteht die Spaltennamen, die Google Contacts und Outlook verwenden. Zum Beispiel:

- Eine Spalte „Categories“, „Groups“ oder „Labels“ wird als Schlagwörter gelesen.
- „Mobile“, „Telephone“ oder die nummerierten Telefonspalten von Google werden als Telefonnummer gelesen.
- „Organisation“ und die Organisationsspalte von Google werden als Firma gelesen.

Zeilen ohne Namen und ohne E-Mail-Adresse werden übersprungen.

## Geburtstage in einer Datei

Geburtstage werden als 1990-06-04, 4 June 1990, June 4 oder --06-04 (ein Geburtstag ohne Jahr) angenommen. Ein Datum wie 04/06/1990 wird bewusst abgelehnt: Im Vereinigten Königreich ist das der 4. Juni, in den USA der 6. April, und Raten wäre für die Hälfte der Nutzer falsch.

## Aus den Kontakten deines Telefons

In der App auf dem Telefon kannst du eine Person aus den Kontakten deines Telefons wählen, um eine neue Karte auszufüllen, oder mit „Importieren“, dann „Personen“ das ganze Telefonbuch auf einmal importieren. Der Gesamtimport überspringt alle, die schon in deinem Adressbuch stehen, du kannst ihn also später gefahrlos wiederholen. In Chrome unter Android bietet die Kontaktauswahl des Browsers dasselbe für einen Namen, eine E-Mail-Adresse und eine Nummer.

BlackBook liest die Kontakte deines Telefons nur, wenn du es darum bittest, und schreibt nie etwas zurück. Die Notiz auf der Kontaktkarte deines Telefons wird nicht übernommen.

## Aufgaben importieren

Wähle „Importieren“, dann „Aufgaben“, um eine Liste zu übernehmen, die du schon anderswo führst. Du kannst mehrere Dateien auf einmal wählen, und jede Datei wird auf deinem Gerät gelesen; nichts wird hochgeladen.

- **Text und Markdown (.txt, .md).** Eine Aufgabe pro Zeile. Aufzählungszeichen und Nummern fallen weg, ein angehaktes Kästchen ([x]) kommt als erledigt an, und eingerückte Zeilen unter einer Aufgabe werden zu ihren Details. Markdown-Überschriften sind Abschnittsnamen, keine Aufgaben, und werden ausgelassen.
- **Tabellen (.csv, .tsv).** Die Spalten werden nach ihrem Namen gelesen: Title, Task oder Content für die Aufgabe, Notes oder Description für ihre Details, Due oder Deadline für ihr Datum und Done, Completed oder Status dafür, ob sie erledigt ist. Der Export von Todoist funktioniert so, wie er ist; seine Abschnitte werden ausgelassen.
- **Kalenderdateien (.ics).** Die Aufgaben in der Datei, mit ihren Details, Fälligkeitsdaten und ob sie erledigt waren.

Fälligkeitsdaten wie 2026-10-25 oder 25 October 2026 werden gelesen. Ein Datum wie 04/06/2026 wird bewusst ausgelassen, wie bei Geburtstagen: Die Aufgabe kommt trotzdem an, nur ohne Datum.

Du siehst, was gefunden wurde, bevor etwas hinzugefügt wird, und kannst jeden Eintrag wegwischen. Der Import schaltet den Tab „Aufgaben“ ein, damit du siehst, was angekommen ist.`,
  },
  {
    id: 'tags-lists-and-hiding',
    title: 'Schlagwörter, E-Mail-Listen und ausgeblendete Personen',
    summary: 'Möglichkeiten, dein Adressbuch zu ordnen, ohne jemanden zu löschen.',
    group: 'So funktioniert es',
    body: `## Schlagwörter

Schlagwörter sind deine eigenen Bezeichnungen, etwa Familie, Arbeit oder Buchclub. Ein neues Adressbuch hat keine, denn wie du Menschen einordnest, entscheidest du. Du kannst beliebig viele anlegen, jedem eine Farbe geben und eine Person unter so viele Schlagwörter setzen, wie passen. Der Filter zeigt alle, die mindestens eines der gewählten Schlagwörter haben.

## E-Mail-Listen

Wenn du den Tab Verteiler einblendest (sein Auge unter Reihenfolge der Tabs in **Diese App anpassen**), kannst du Gruppen von Personen führen, denen du gemeinsam schreibst. Eine Liste ist eine Art Schlagwort. Wenn du eine Liste kopierst, erhältst du eine Zeile mit Namen und Adressen, die du direkt in das An-Feld von Gmail, Outlook oder Apple Mail einfügen kannst. Personen ohne E-Mail-Adresse werden ausgelassen, und eine doppelte Adresse erscheint nur einmal.

## Jemanden aus der Liste ausblenden

Wische auf dem Telefon eine Karte nach rechts oder verwende die runde Schaltfläche in ihrer Ecke, um jemanden aus der Hauptliste zu nehmen. Die Person ist beim Durchblättern ausgeblendet, nie bei der Suche: Tippe ihren Namen ein, und sie erscheint abgeblendet, mit derselben Schaltfläche, um sie zurückzuholen. Eine Schublade am Ende der Liste zeigt alle Ausgeblendeten.

## Eine Geburtstagserinnerung ausblenden

Die Geburtstagsansicht zeigt alle Personen mit eingetragenem Geburtstag, den nächsten zuerst. Du kannst eine Person aus dieser Ansicht ausblenden, ohne das Datum zu löschen. Jemanden aus der Hauptliste auszublenden und seinen Geburtstag auszublenden, sind zwei getrennte Entscheidungen.

## Löschen

Beim Löschen wird immer zuerst nachgefragt und genannt, wer gelöscht wird. Auf dem Telefon legt das Wischen einer Karte nach links nur die Schaltfläche zum Löschen frei; die Geste allein löscht nichts. Du kannst auch mehrere Personen auswählen, um sie gemeinsam zu löschen, zu verschlagworten oder auszublenden.`,
  },
  {
    id: 'the-pin-lock',
    title: 'Was die PIN-Sperre tut und was nicht',
    summary: 'Eine vierstellige Sperre für die App, keine Verschlüsselung des Adressbuchs.',
    group: 'Datenschutz und Sicherheit',
    body: `Du kannst eine vierstellige PIN festlegen, nach der BlackBook bei jedem Start auf diesem Gerät fragt: nachdem es geschlossen oder die Seite neu geladen wurde. Wenn du aus einer anderen App zurückwechselst, wird nicht erneut gefragt. Sie soll jemanden fernhalten, der dein Telefon oder deinen Laptop in die Hand nimmt.

## Was sie schützt

- Niemand kann die App auf diesem Gerät ohne die PIN öffnen.
- Nach fünf falschen Versuchen hintereinander lässt dich das Tastenfeld warten, bevor du es erneut versuchen kannst, und die Wartezeit verdoppelt sich jedes Mal.
- Deine PIN selbst wird nie gespeichert. BlackBook bewahrt nur einen unkenntlich gemachten Fingerabdruck davon auf, dessen Prüfung absichtlich langsam ist. Das macht Raten aufwendig.
- Die Sperre gehört nur zu diesem Gerät und wird nie hochgeladen.

## Was sie nicht tut

Die PIN sperrt die App, nicht die Daten. Dein Adressbuch liegt weiterhin genau so im Speicher des Geräts wie zuvor. Sie ersetzt also nicht die Bildschirmsperre und den Code deines Geräts. Vier Ziffern ergeben nur 10.000 Kombinationen – viel zu wenig für einen sicheren Schlüssel.

## Wenn du deine PIN vergisst

Niemand kann dir deine PIN nennen oder die Sperre für dich aufheben. Der einzige Weg an einer vergessenen PIN vorbei ist die Schaltfläche „PIN vergessen?“ auf dem Sperrbildschirm. Sie **löscht das Adressbuch auf diesem Gerät** und beginnt neu, ohne Sperre. Genau deshalb ist sie sicher: Ein Fremder könnte die App leeren, aber nie lesen.

Wenn du die verschlüsselte Online-Sicherung nutzt, ist eine vergessene PIN nur lästig: Melde dich erneut an (und gib deine Passphrase für die Sicherung ein, falls du eine hinzugefügt hast), und dein Adressbuch ist wieder da. Wenn du eine Sicherungsdatei hast, ist eine vergessene PIN nur lästig: Wähle nach dem Zurücksetzen „Importieren“, dann „BlackBook-Sicherung wiederherstellen“, wähle die Datei, und dein Adressbuch ist wieder da. Ohne Sicherung gibt es nichts wiederherzustellen. Speichere also eine Sicherung, bevor du eine PIN festlegst.`,
  },
  {
    id: 'encrypted-online-backup',
    title: 'Die verschlüsselte Online-Sicherung',
    summary: 'Wie dein Adressbuch verschlüsselt wird, bevor es das Gerät verlässt, wer den Schlüssel hat und was eine Passphrase hinzufügt.',
    group: 'Datenschutz und Sicherheit',
    body: `Die Online-Sicherung ist freiwillig und braucht eine Universal ID. Mit der Anmeldung wird sie eingeschaltet (in der App auf dem Telefon meldest du dich unter „Anpassen“, dann „Konto“ an). Ab dann speichert BlackBook eine Kopie deines Adressbuchs auf den Servern von UNI·SIM. So übersteht es den Verlust eines Geräts und öffnet sich auf jedem Gerät, auf dem du dich anmeldest. Die Einstellungen der Sicherung findest du unter „Online-Sicherung“: in der App auf dem Telefon „Anpassen“, dann „Konto“, dann „Online-Sicherung“, auf der Website „Aktionen“, dann „Erweitert“, dann „Online-Sicherung“.

## Verschlüsselt, bevor es losgeht

Dein Adressbuch wird auf deinem Gerät verschlüsselt, bevor irgendetwas gesendet wird, mit **AES-GCM und einem 256-Bit-Schlüssel**, einem weit verbreiteten Standard. Wer die Online-Kopie lesen kann, hängt davon ab, wo dieser Schlüssel liegt – und das entscheidest du.

## Ohne Passphrase (die Voreinstellung)

Der Schlüssel ist ein zufälliger und liegt bei deinem Konto auf den Servern von UNI·SIM. Deshalb kann ein neues Gerät dein Adressbuch allein durch die Anmeldung öffnen. Nur dein eigenes Konto kann ihn abrufen, aber UNI·SIM **könnte** die Online-Kopie technisch lesen, wie bei den meisten Apps, die synchronisieren.

## Mit einer Passphrase

Setze beim Einschalten der Sicherung das Häkchen bei „Mit einer Passphrase schützen“ oder wähle später unter „Online-Sicherung“ „Passphrase hinzufügen“. Dann kann niemand außer dir die Online-Kopie lesen, auch UNI·SIM nicht.

- Der Schlüssel wird mit PBKDF2 und SHA-256 in 600.000 Durchläufen aus deiner Passphrase abgeleitet, was jeden Rateversuch langsam und teuer macht, und der Schlüssel wird vom Server entfernt.
- Deine Passphrase verlässt nie dein Gerät. Sie ist **nicht** das Passwort deiner Universal ID, und eine Änderung dieses Passworts wirkt sich nicht auf sie aus.
- Jedes deiner anderen Geräte fragt einmal danach.

Das ist wichtig, weil sich die Menschen in deinem Adressbuch nirgends angemeldet haben. Ihre Namen, Adressen und deine privaten Notizen über sie verdienen dieselbe Sorgfalt wie deine eigenen Daten.

## Mit Passphrase gibt es keine Wiederherstellung

UNI·SIM besitzt dann keine Kopie deines Schlüssels und kann deine Passphrase nicht zurücksetzen. Wenn du sie vergisst, kann niemand die Online-Kopie öffnen. Das Adressbuch auf deinem Gerät ist davon nicht betroffen – deshalb ist die Online-Kopie eine Sicherung und nicht die Hauptkopie.

## Ein Gerät merken

Mit einer Passphrase kannst du ein Gerät den Schlüssel merken lassen, damit du die Passphrase nicht jedes Mal eingeben musst. Der Schlüssel wird so gespeichert, dass die App ihn verwenden, aber nicht auslesen kann. Abmelden oder „Dieses Gerät vergessen“ entfernt ihn.

## Ändern oder löschen

Zum Ändern der Passphrase oder für „Passphrase entfernen“ brauchst du die aktuelle, auch auf einem Gerät, das sie sich merkt. Die Sicherung wird dann in einem Schritt neu verschlüsselt. Wenn du sie entfernst, liegt wieder ein zufälliger Schlüssel bei deinem Konto, und deine Geräte öffnen die Online-Kopie allein durch die Anmeldung. „Ausschalten und Online-Kopie löschen“ löscht die Online-Kopie vollständig, lässt das Adressbuch auf deinem Gerät, wie es ist, und sorgt dafür, dass eine erneute Anmeldung auf diesem Gerät die Sicherung nicht wieder einschaltet. Wenn du deine Universal ID löschst, wird die Online-Kopie mitgelöscht.

Die Sicherung ist auf etwa 2 MB verschlüsselte Daten begrenzt, das sind viele Tausend Personen. Meist sind sehr lange Notizen der Grund, wenn ein Adressbuch diese Grenze erreicht.`,
  },
  {
    id: 'backup-file',
    title: 'Deine Sicherungsdatei',
    summary: 'Eine Datei mit allem aus deinem Adressbuch, ein optionales Passwort und wie du sie wieder öffnest.',
    group: 'Datenschutz und Sicherheit',
    body: `Eine Sicherungsdatei ist eine vollständige Kopie deines Adressbuchs in einer einzigen Datei. Um eine zu speichern, öffne „Sicherung & Export“ (in der App auf dem Telefon „Anpassen“, dann „Sicherung & Export“; auf der Website „Aktionen“, dann „Erweitert“, dann „Sicherung & Export“) und wähle „Sicherung erstellen“. Auf dem Telefon öffnet sich das Teilen-Menü, sodass du die Datei in „Dateien“, in einem Cloud-Speicher oder in einer E-Mail an dich selbst ablegen kannst; im Browser wird sie heruntergeladen.

## Was sie enthält

- Jede Person mit allen Feldern: Name, E-Mail, Telefon, Firma, Adresse, Geburtstag, Notizen, Schlagwörter, wer angeheftet und wer ausgeblendet ist.
- Deine Schlagwörter und E-Mail-Listen.
- Deine Aufgabenliste.
- Deine Einstellungen unter „Diese App anpassen“ und die Ansicht, mit der die Liste öffnet.

Deine PIN ist nicht enthalten. Die PIN gehört zum Gerät.

## Mit einem Passwort schützen

Dein Adressbuch handelt von anderen Menschen, die sich nirgends angemeldet haben. Deshalb kannst du die Datei mit einem Passwort sperren. Eine neue Sicherung fragt nach einem Passwort. Wähle „Unverschlüsselt“ nur, wenn du eine Datei ohne Passwort möchtest.

- Die Datei wird mit **AES-GCM und einem 256-Bit-Schlüssel** verschlüsselt, einem weit verbreiteten Standard.
- Der Schlüssel wird aus deinem Passwort mit PBKDF2, SHA-256 und 600.000 Durchläufen abgeleitet. Das macht jeden Rateversuch langsam und teuer.
- Das Passwort wird nie gespeichert oder irgendwohin gesendet. Ohne es kann niemand die Datei öffnen, auch UNI·SIM nicht, und es lässt sich nicht zurücksetzen.

Ohne Passwort ist die Datei reiner Text, wie ein CSV-Export: Wer sie in die Hände bekommt, kann sie lesen.

## Eine Sicherung öffnen

Wähle „Importieren“, dann „BlackBook-Sicherung wiederherstellen“ (in der App auf dem Telefon „Anpassen“, dann „Importieren“; auf der Website „Aktionen“, dann „Erweitert“, dann „Importieren“). Wähle „Sicherung öffnen“ und dann die Datei, oder zieh sie im Browser in das Fenster. Hat sie ein Passwort, wirst du danach gefragt. Wähle dann:

- **Zum Vorhandenen hinzufügen.** Alles, was schon auf diesem Gerät ist, bleibt. Personen und Aufgaben aus der Datei werden hinzugefügt, und ist etwas in beiden vorhanden, bleibt die zuletzt bearbeitete Fassung. Wer hier schon mit demselben Namen und derselben E-Mail-Adresse oder Telefonnummer steht, wird nicht doppelt hinzugefügt, und Schlagwörter mit gleichem Namen werden zu einem.
- **Alles ersetzen.** Das Adressbuch auf diesem Gerät wird nach deiner Bestätigung durch das aus der Datei ersetzt.

BlackBook prüft jedes Feld einer Datei, bevor es sie verwendet. Eine beschädigte oder bearbeitete Datei kann die App also nicht durcheinanderbringen.`,
  },
  {
    id: 'using-two-devices',
    title: 'BlackBook auf mehreren Geräten nutzen',
    summary: 'Zusammenführen bei der Anmeldung, automatisches Speichern und was passiert, wenn zwei Geräte sich widersprechen.',
    group: 'Datenschutz und Sicherheit',
    body: `Mit eingeschalteter Online-Sicherung kannst du dasselbe Adressbuch auf Telefon, Tablet und Computer öffnen. Jedes Gerät hat seine eigene Kopie, und die Online-Sicherung hält sie auf demselben Stand.

## Auf einem neuen Gerät anmelden

1. Melde dich mit deiner Universal ID an (in der App auf dem Telefon unter „Anpassen“, dann „Konto“).
2. Wenn du die Sicherung mit einer Passphrase geschützt hast, gib sie ein. Ohne Passphrase genügt die Anmeldung.
3. Hat dieses Gerät schon eigene Personen oder Aufgaben, etwa solche, die du vor der Anmeldung hinzugefügt hast, führt BlackBook sie in die Online-Kopie zusammen und speichert diese sofort. Du musst nichts auswählen.

Beim Zusammenführen ist die Online-Kopie die Grundlage, und die Personen dieses Geräts werden ergänzt. Wer schon vorhanden ist – als dieselbe Karte oder mit demselben Namen und derselben E-Mail-Adresse oder Telefonnummer –, wird nicht doppelt hinzugefügt. Schlagwörter mit gleichem Namen werden zu einem. Zusammenführen fügt immer nur hinzu: Jemand, den du auf einem anderen Gerät gelöscht hast, kann also von einem Gerät zurückkommen, auf dem er noch steht. Um stattdessen die Online-Kopie genau so zu übernehmen, wie sie ist, öffne „Online-Sicherung“ (in der App auf dem Telefon „Anpassen“, dann „Konto“, dann „Online-Sicherung“; auf der Website „Aktionen“, dann „Erweitert“, dann „Online-Sicherung“) und wähle „Online-Kopie abrufen“.

## Speichern

Solange die Sicherung eingeschaltet ist, wird jede Änderung wenige Sekunden danach verschlüsselt und online gespeichert. Der Synchronisierungshinweis neben dem Titel zeigt, dass gerade gespeichert wird. Wenn du BlackBook auf einem anderen Gerät öffnest, holt es die neuere Kopie.

## Wenn zwei Geräte sich widersprechen

Die Online-Kopie wird als ganzes Adressbuch gespeichert. Haben zwei Geräte das Adressbuch seit dem letzten Speichern beide geändert, entscheidet BlackBook nicht stillschweigend. Es hält an und fragt, welche Version bleiben soll: die neuere Online-Kopie oder die dieses Geräts. Die andere wird ersetzt. Exportiere im Zweifel vorher eine CSV-Datei.

## Nach einer Änderung der Passphrase

Wenn du auf einem Gerät eine Passphrase hinzufügst oder sie änderst, hören deine anderen Geräte auf zu speichern und fragen einmal danach. Auf ihnen geht nichts verloren, und beim Entsperren bieten sie an, ihre Personen wieder zusammenzuführen. Ein Gerät mit dem alten Schlüssel kann die Änderung nicht überschreiben. Wenn du die Passphrase entfernst, öffnen deine anderen Geräte die Online-Kopie wieder von selbst.

## Dein Adressbuch ohne Konto umziehen

1. Speichere auf dem Gerät, auf dem dein Adressbuch ist, unter „Sicherung & Export“ eine Sicherungsdatei. Ein Passwort ist sinnvoll, wenn die Datei per E-Mail oder über einen Cloud-Speicher reist.
2. Bringe die Datei auf das andere Gerät, zum Beispiel per AirDrop, Cloud-Speicher oder E-Mail.
3. Öffne auf dem anderen Gerät BlackBook, wähle „Importieren“, dann „BlackBook-Sicherung wiederherstellen“, und dann die Datei.

Ist das andere Gerät neu, wähle „Alles ersetzen“. Hat es schon eigene Personen, wähle „Zum Vorhandenen hinzufügen“, und die beiden Adressbücher werden zusammengeführt.`,
  },
  {
    id: 'notes-from-onenote',
    title: "Notizen aus OneNote übernehmen",
    summary: "Seiten aus OneNote exportieren und als Notizen importieren – oder als Personen mit je einer Seite.",
    group: "So funktioniert es",
    body: `BlackBook kann ein OneNote-Notizbuch nicht selbst öffnen, liest aber die Dateien, die OneNote exportiert. Alles wird auf deinem Gerät gelesen; nichts wird hochgeladen.

## OneNote für Windows

1. Öffne die Seite oder den Abschnitt, den du übernehmen möchtest.
2. Wähle **Datei** ▸ **Exportieren**.
3. Wähle unter **Aktuelles exportieren** **Seite** oder **Abschnitt**.
4. Wähle unter **Format auswählen** **Word-Dokument** (.docx) oder, wenn Word nicht angeboten wird, **Webseite in einer Datei** (.mht).
5. Wähle **Exportieren** und speichere die Datei.

Ein ganzes Notizbuch lässt sich nicht als Word-Datei exportieren: Exportiere es Abschnitt für Abschnitt.

## OneNote auf dem Mac oder im Web

Laut Microsoft können OneNote für Mac und OneNote für das Web noch keine Seiten exportieren. Öffne das Notizbuch in OneNote für Windows (im Web: **Bearbeitung** ▸ **In Desktop-App öffnen**) oder kopiere eine Seite nach der anderen: alles auf der Seite markieren, kopieren, in ein Text- oder Word-Dokument einfügen und dieses speichern.

## In BlackBook importieren

Wähle **Importieren** ▸ **Notizen**: In der App auf dem Telefon findest du „Importieren“ unter **Anpassen**, auf der Website unter **Aktionen** ▸ **Erweitert**. Du kannst mehrere Dateien auf einmal wählen: Word (.docx), Webseiten (.html, .htm, .mht), reiner Text (.txt) und Markdown (.md).

- Eine Word-Datei mit mehreren OneNote-Seiten wird zu einer Notiz pro Seite, getrennt an jedem Seitentitel.
- Der Titel jeder Notiz ist der Seitentitel, sonst die erste Überschrift, sonst der Dateiname.
- Der Text kommt als reiner Text: Absätze und Listen bleiben erhalten, Formatierung, Bilder, Zeichnungen und Anhänge nicht.
- Hat OneNote das Datum der Seite unter den Titel geschrieben, wird es zum Datum der Notiz.

Du siehst, was gefunden wurde, bevor etwas hinzugefügt wird, und kannst jeden Eintrag wegwischen. Der Import schaltet den Tab „Notizen“ ein.

## Eine Seite pro Person

Wenn du für jede Person eine eigene Seite führst, etwa in einem Abschnitt „Personen“, wähle stattdessen **Importieren** ▸ **Personen aus OneNote**. Jede Seite wird zu einer Person unter „Personen“:

- Der Seitentitel ist ihr Name, und der Text der Seite kommt in ihre Notizen.
- Das Datum, das OneNote unter den Titel schreibt, wird zum Tag, an dem sie hinzugefügt wurde.
- Wer mit diesem Namen schon in deinem Adressbuch steht, behält, was er hat, und die Seite wird unter seinen Notizen angefügt. Dieselbe Seite noch einmal zu importieren fügt nichts hinzu.

Bevor etwas hinzugefügt wird, siehst du jede Seite und kannst alle wegwischen, die nicht von einer Person handeln. Außerdem wählst du, wie sie mit Schlagwörtern versehen werden:

- **Nach Abschnitt**: Alle aus der Datei eines Abschnitts erhalten dessen Namen als Schlagwort; exportierst du den Abschnitt „People - James“, erhalten sie das Schlagwort „People - James“. Dafür muss die Datei den Namen behalten, den OneNote ihr gegeben hat.
- **Ein Schlagwort für alle**: Gib ein Schlagwort ein, neu oder eines, das du schon hast.
- **Kein Schlagwort**.`,
  },
]

export default articles
