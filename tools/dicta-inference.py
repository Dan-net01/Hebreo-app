"""Diagnostic only; Dicta, CC BY 4.0. No production approval."""
import json
import pathlib
import sys
import unicodedata
import importlib.util
import torch
from transformers import BertTokenizerFast

root = pathlib.Path(sys.argv[1]).resolve()
spec = importlib.util.spec_from_file_location("BertForDiacritization", root / "BertForDiacritization.py")
module = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = module
spec.loader.exec_module(module)
tokenizer = BertTokenizerFast.from_pretrained(str(root), local_files_only=True)
model, info = module.BertForDiacritization.from_pretrained(str(root), local_files_only=True, use_safetensors=True, output_loading_info=True)
for key in ("missing_keys", "unexpected_keys", "mismatched_keys", "error_msgs"):
    if info.get(key):
        raise RuntimeError("Unexpected loading information: " + key + ": " + str(info[key]))
model.eval()
torch.set_num_threads(2)
inputs = json.load(sys.stdin)
if not isinstance(inputs, dict) or len(inputs) != 6 or any(not isinstance(s,str) or len(s)>256 for s in inputs.values()):
    raise ValueError("Invalid diagnostic inputs")
with torch.inference_mode():
    predictions = model.predict(list(inputs.values()), tokenizer, mark_matres_lectionis="")
def strip(s):
    return "".join(c for c in unicodedata.normalize("NFD",s) if not unicodedata.category(c).startswith("M"))
if len(predictions)!=len(inputs) or any(strip(p)!=strip(s) for p,s in zip(predictions,inputs.values())):
    raise ValueError("Model altered original text: " + repr([(k,s,p) for (k,s),p in zip(inputs.items(),predictions) if strip(p)!=strip(s)]) + "; output count=" + str(len(predictions)))
print(json.dumps(dict(zip(inputs,predictions)),ensure_ascii=False))
