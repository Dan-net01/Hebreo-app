"""Diagnostic only. Predictions must come from an independently audited runner.
Dicta: The Israel Center for Text Analysis, CC BY 4.0.
https://huggingface.co/dicta-il/dictabert-large-char-menaked
Revision d311fbf7c403e50b040440e4859ac78064d025d0.
"""
import json
import sys
import unicodedata as u

def norm(s):
    return u.normalize("NFC", s)

def strip(s):
    return "".join(c for c in u.normalize("NFD", s) if not u.category(c).startswith("M"))

PAIRS = [
    ("door", "הַדֶּלֶת פְּתוּחָה", "הַדֶּלֶת פָּתוּחָה"),
    ("book", "הַסֵּפֶר חָדָשׁ", "הַסָּפֶר חָדָשׁ"),
    ("house", "הַבַּיִת גָּדוֹל", "הַבַּיִת גֶּדוֹל"),
    ("water", "אֲנִי שׁוֹתֶה מַיִם", "אֲנִי שׁוֹתֶה מֵיִם"),
    ("child", "הַיֶּלֶד קוֹרֵא", "הַיָּלֶד קוֹרֵא"),
    ("window", "הַחַלּוֹן סָגוּר", "הַחֶלּוֹן סָגוּר"),
    ("mother", "אִמָּא אוֹכֶלֶת", "אִמָּא אוֹכָלֶת"),
    ("father", "אַבָּא עוֹבֵד", "אַבָּא עוֹבָד"),
    ("girl", "הַיַלְדָּה כּוֹתֶבֶת", "הַיַלְדָּה כּוֹתָבֶת"),
    ("bread", "אֲנִי אוֹכֵל לֶחֶם", "אֲנִי אוֹכֵל לָחֶם"),
    ("dog", "הַכֶּלֶב קָטָן", "הַכָּלֶב קָטָן"),
    ("night", "לַיְלָה טוֹב", "לַיְלֶה טוֹב"),
]
def evaluate(predictions):
    if set(predictions) != {p[0] for p in PAIRS}:
        raise ValueError("Missing or unexpected prediction IDs")
    correct = false_approvals = 0
    for key, good, bad in PAIRS:
        prediction = predictions[key]
        if not isinstance(prediction, str) or strip(prediction) != strip(good):
            raise ValueError("Prediction changed source text: " + key)
        for candidate, expected in [(good, True), (bad, False)]:
            approved = norm(candidate) == norm(prediction)
            correct += approved == expected
            false_approvals += approved and not expected
            print(json.dumps(dict(id=key, candidate=candidate, prediction=prediction, expected=expected, approved=approved), ensure_ascii=False))
    print(json.dumps(dict(total=2*len(PAIRS), correct=correct, falseApprovals=false_approvals)))
    return correct == 2*len(PAIRS) and false_approvals == 0

if __name__ == "__main__":
    if sys.argv[1:] == ["--inputs"]:
        print(json.dumps({key: strip(good) for key, good, _ in PAIRS}, ensure_ascii=False))
    elif len(sys.argv) == 2:
        with open(sys.argv[1], encoding="utf-8") as f:
            sys.exit(0 if evaluate(json.load(f)) else 1)
    else:
        sys.exit("Usage: dicta-benchmark.py --inputs | predictions.json")
