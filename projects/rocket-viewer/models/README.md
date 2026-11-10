# models/

Put your exported CAD files here, with exactly the names that `data/rocket.json` uses. The editor's **Save** section lists them.

## SolidWorks (aft section)

1. Open the **assembly** (`.SLDASM`), not a single part.
2. **File → Save As**, then *Save as type*: **STEP AP214 (*.step; *.stp)**.
3. Optional: under **Options…**, keep *Output as* "Solid/Surface geometry".
4. Save as, for example, `aft-section.step`.

The component names (Fin-1, Fin-2, Motor tube-1 …) become the part names in the viewer. Name your components clearly in the FeatureManager tree before exporting, because that's what visitors will see. You can still rename them in the viewer's editor.

## Fusion 360 (forward section)

1. Open the top-level design.
2. **File → Export**, then *Type*: **STEP Files (*.stp)**.
3. Save as, for example, `forward-section.stp`.

Fusion component names become part names. Version suffixes such as "v3" and ":1" are stripped automatically.

## Shared datum (optional)

If both projects use the same station datum, export each section relative to it. Then choose **"Use the coordinates in the files"** in the editor and the sections line up exactly as designed.

## Big files

Keep each file under about 20 MB, and never over 100 MB (GitHub's limit). If a STEP is too big:

- simplify fasteners, threads and text before exporting; or
- export the parts as **OBJ** (Fusion) or **STL** (SolidWorks, coarse resolution), import them into Blender, and export **glTF Binary (.glb)** with **Draco compression**. Use the .glb instead, and set its units in the editor if needed. Part names come from the Blender object names.
