# FEN Tool Composition Library Backup Format (v1)

This document specifies the JSON format used for full-library backups (`*.json`) and single-composition exports.

## Full Library Backup (`fen-tool-library-backup`)

```json
{
  "format": "fen-tool-library-backup",
  "schemaVersion": 1,
  "exportedAt": 1734020000000,
  "folders": [
    {
      "id": "uuid",
      "name": "Mate in 2",
      "parentId": null,
      "createdAt": 1734010000000,
      "updatedAt": 1734010000000
    }
  ],
  "compositions": [
    {
      "id": "uuid",
      "folderId": "folder-uuid-or-null",
      "title": "Untitled Composition",
      "stipulation": "#2",
      "authors": ["Composer Name"],
      "tags": ["miniature", "circe"],
      "notes": "Theme and notes",
      "status": "draft",
      "currentVersionId": "version-uuid-or-null",
      "activeDraft": {
        "fen": "8/8/8/8/8/8/8/K6k",
        "popeyeInput": "Stipulation #2\nOption Variation",
        "conditions": ["Circe"],
        "twins": ["b) wKa1-->b1"],
        "stipulation": "#2",
        "authors": ["Composer Name"],
        "tags": ["miniature", "circe"],
        "notes": "Theme and notes",
        "solution": "1.Ra2!",
        "popeyeOutput": "1.Ra2!"
      },
      "createdAt": 1734010000000,
      "updatedAt": 1734020000000
    }
  ],
  "versions": [
    {
      "id": "version-uuid",
      "compositionId": "composition-uuid",
      "label": "v1",
      "versionNotes": "Initial draft",
      "fen": "8/8/8/8/8/8/8/K6k",
      "popeyeInput": "Stipulation #2\nOption Variation",
      "conditions": ["Circe"],
      "twins": ["b) wKa1-->b1"],
      "stipulation": "#2",
      "authors": ["Composer Name"],
      "tags": ["miniature", "circe"],
      "notes": "Theme and notes",
      "solution": "1.Ra2!",
      "popeyeOutput": "1.Ra2!",
      "createdAt": 1734015000000
    }
  ]
}
```

## Single Composition Export (`fen-tool-composition`)

Uses `"format": "fen-tool-composition"`, `"schemaVersion": 1`, `"composition"`, and `"versions"` (all saved checkpoints for that composition).
