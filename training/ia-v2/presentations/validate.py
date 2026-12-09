"""Check the published decks, their slide order, notes, and internal links."""
import posixpath
import sys
from pathlib import Path
from urllib.parse import unquote, urlsplit
from xml.etree import ElementTree as ET
from zipfile import ZipFile

SLIDE_COUNTS = (21, 27, 28, 31, 30, 36)
PRESENTATION = '{http://schemas.openxmlformats.org/presentationml/2006/main}'
RELATIONSHIP = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'
TEXT = '{http://schemas.openxmlformats.org/drawingml/2006/main}'


def require(condition, message):
    if not condition:
        raise ValueError(message)


def check_deck(path, expected):
    with ZipFile(path) as deck:
        require(deck.testzip() is None, 'ZIP checksum mismatch')
        names = set(deck.namelist())
        require(len(names) == len(deck.namelist()), 'duplicate ZIP member')
        parts = {
            name: ET.fromstring(deck.read(name))
            for name in names if name.endswith(('.xml', '.rels'))
        }
        links = {}
        for name, root in parts.items():
            if not name.endswith('.rels'):
                continue
            directory, relation_file = posixpath.split(name)
            parent = posixpath.dirname(directory)
            owner = posixpath.join(parent, relation_file.removesuffix('.rels'))
            require(name == '_rels/.rels' or owner in names, f'{name}: missing owner')
            links[owner] = {}
            for relation in root:
                identifier = relation.attrib['Id']
                require(identifier not in links[owner], f'{name}: duplicate {identifier}')
                links[owner][identifier] = (relation.attrib['Type'], None)
                if relation.get('TargetMode') == 'External':
                    continue
                target = unquote(urlsplit(relation.attrib['Target']).path)
                target = posixpath.normpath(
                    target.lstrip('/') if target.startswith('/') else posixpath.join(parent, target)
                )
                require(target in names, f'{name}: missing {target}')
                links[owner][identifier] = (relation.attrib['Type'], target)

        presentation = 'ppt/presentation.xml'
        slide_ids = parts[presentation].findall(f'{PRESENTATION}sldIdLst/{PRESENTATION}sldId')
        require(len(slide_ids) == expected, f'expected {expected} slides, got {len(slide_ids)}')
        seen_slides, seen_notes = set(), set()
        for slide_id in slide_ids:
            kind, slide = links[presentation][slide_id.attrib[f'{RELATIONSHIP}id']]
            require(kind.endswith('/slide') and slide in parts, f'invalid slide {slide}')
            require(slide not in seen_slides, f'repeated slide {slide}')
            seen_slides.add(slide)
            notes = [target for kind, target in links[slide].values() if kind.endswith('/notesSlide')]
            require(len(notes) == 1 and notes[0] in parts, f'{slide}: missing or ambiguous notes')
            note = notes[0]
            require(note not in seen_notes, f'reused notes {note}')
            seen_notes.add(note)
            require(any(kind.endswith('/slide') and target == slide
                        for kind, target in links[note].values()), f'{note}: bad slide backlink')
            bodies = [shape for shape in parts[note].iter(f'{PRESENTATION}sp')
                      if any(ph.get('type') == 'body' for ph in shape.iter(f'{PRESENTATION}ph'))]
            require(any((run.text or '').strip() for body in bodies for run in body.iter(f'{TEXT}t')),
                    f'{note}: empty speaker notes')


if __name__ == '__main__':
    library = Path(__file__).resolve().parents[3] / 'content/library/files'
    for day, count in enumerate(SLIDE_COUNTS, 1):
        path = library / f'Batisseur-IA-J{day}.pptx'
        try:
            check_deck(path, count)
        except (OSError, ValueError, KeyError, ET.ParseError) as error:
            sys.exit(f'{path.name}: {error}')
        print(f'{path.name}: {count} slides with notes')
