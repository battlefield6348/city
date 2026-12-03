"""Convert the selected CC0 Downtown City MegaKit model into a web-ready GLB."""
import argparse
import io
import json
import struct
from pathlib import Path
from zipfile import ZipFile

from PIL import Image

parser = argparse.ArgumentParser()
parser.add_argument("archive", type=Path)
parser.add_argument("output", type=Path)
args = parser.parse_args()
source = "Exports/glTF (Godot)/"
name = "Building_Small_1"

with ZipFile(args.archive) as archive:
    model = json.loads(archive.read(f"{source}{name}.gltf"))
    buffer = bytearray(archive.read(f"{source}{name}.bin"))
    source_images = model["images"]
    source_textures = model["textures"]
    model["images"] = []
    model["textures"] = []
    image_indices = {}
    for material in model["materials"]:
        for key in ("normalTexture", "occlusionTexture", "emissiveTexture"):
            material.pop(key, None)
        pbr = material["pbrMetallicRoughness"]
        pbr.pop("metallicRoughnessTexture", None)
        base = pbr.get("baseColorTexture")
        if base is None:
            continue
        original = source_textures[base["index"]]
        image_index = original["source"]
        if image_index not in image_indices:
            image = Image.open(io.BytesIO(archive.read(source + source_images[image_index]["uri"])))
            image.thumbnail((512, 512), Image.Resampling.LANCZOS)
            png = io.BytesIO()
            image.save(png, format="PNG", optimize=True)
            buffer.extend(bytes(-len(buffer) % 4))
            view = len(model["bufferViews"])
            model["bufferViews"].append({"buffer": 0, "byteOffset": len(buffer), "byteLength": len(png.getbuffer())})
            image_indices[image_index] = len(model["images"])
            model["images"].append({"mimeType": "image/png", "bufferView": view})
            buffer.extend(png.getbuffer())
        base["index"] = len(model["textures"])
        model["textures"].append({**original, "source": image_indices[image_index]})

buffer.extend(bytes(-len(buffer) % 4))
model["buffers"] = [{"byteLength": len(buffer)}]
metadata = json.dumps(model, separators=(",", ":")).encode()
metadata += b" " * (-len(metadata) % 4)
args.output.parent.mkdir(parents=True, exist_ok=True)
with args.output.open("wb") as glb:
    glb.write(struct.pack("<4sII", b"glTF", 2, 28 + len(metadata) + len(buffer)))
    glb.write(struct.pack("<I4s", len(metadata), b"JSON"))
    glb.write(metadata)
    glb.write(struct.pack("<I4s", len(buffer), b"BIN\0"))
    glb.write(buffer)
