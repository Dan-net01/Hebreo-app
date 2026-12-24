"""Diagnostic only; Dicta, CC BY 4.0. No production approval."""
import json
import pathlib
import sys
import unicodedata
import importlib.util
import torch
from transformers import PreTrainedTokenizerFast

root = pathlib.Path(sys.argv[1]).resolve()
spec = importlib.util.spec_from_file_location("BertForDiacritization", root / "BertForDiacritization.py")
module = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = module
spec.loader.exec_module(module)
tokenizer = PreTrainedTokenizerFast(tokenizer_file=str(root / "tokenizer.json"), unk_token="[UNK]", cls_token="[CLS]", sep_token="[SEP]", pad_token="[PAD]", mask_token="[MASK]", model_max_length=2048)
for token, expected in (("[UNK]",0),("[CLS]",1),("[SEP]",2),("[PAD]",3),("[MASK]",4)):
    if tokenizer.convert_tokens_to_ids(token)!=expected:
        raise ValueError("Unexpected special token ID: "+token)
model, info = module.BertForDiacritization.from_pretrained(str(root), local_files_only=True, use_safetensors=True, output_loading_info=True)
for key in ("missing_keys", "unexpected_keys", "mismatched_keys", "error_msgs"):
    if info.get(key):
        raise RuntimeError("Unexpected loading information: " + key + ": " + str(info[key]))
model.eval()
torch.set_num_threads(2)
inputs = json.load(sys.stdin)
if not isinstance(inputs, dict) or not 1 <= len(inputs) <= 64 or any(not isinstance(s,str) or len(s)>256 for s in inputs.values()):
    raise ValueError("Invalid diagnostic inputs")
encoded = tokenizer(list(inputs.values()), padding="longest", return_offsets_mapping=True, return_special_tokens_mask=True)
for sentence, offsets, ids, special in zip(inputs.values(), encoded["offset_mapping"], encoded["input_ids"], encoded["special_tokens_mask"]):
    expected = [i for i,c in enumerate(sentence) if "\u05d0" <= c <= "\u05ea"]
    actual = []
    for (start,end), token_id, is_special in zip(offsets,ids,special):
        if is_special:
            continue
        if end-start != 1 or token_id == tokenizer.unk_token_id:
            raise ValueError("Non-character or unknown token: "+repr((sentence,offsets,tokenizer.convert_ids_to_tokens(ids))))
        if "\u05d0" <= sentence[start] <= "\u05ea":
            actual.append(start)
    if actual != expected:
        raise ValueError("Hebrew character coverage mismatch: "+repr((sentence,actual,expected)))
print("Character alignment verified for all diagnostic inputs",file=sys.stderr)
with torch.inference_mode():
    predictions = model.predict(list(inputs.values()), tokenizer, mark_matres_lectionis="")
def strip(s):
    return "".join(c for c in unicodedata.normalize("NFD",s) if not unicodedata.category(c).startswith("M"))
if len(predictions)!=len(inputs) or any(strip(p)!=strip(s) for p,s in zip(predictions,inputs.values())):
    raise ValueError("Model altered original text: " + repr([(k,s,p) for (k,s),p in zip(inputs.items(),predictions) if strip(p)!=strip(s)]) + "; output count=" + str(len(predictions)))
print(json.dumps(dict(zip(inputs,predictions)),ensure_ascii=False))
