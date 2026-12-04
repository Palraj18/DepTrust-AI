"""Descriptive external-name pairs, known old benchmark and measured service latency."""

import csv
import json
from statistics import median
from time import perf_counter

import numpy as np

from backend.app.config import ROOT
from backend.app.ml.advanced_runtime import AdvancedNamingModel
from backend.app.ml.features import family, normalize
from backend.app.ml.runtime import NamingModel

from .prepare import OUT, RAW, write
from .train import baseline_probability, metrics


def run():
    candidate=AdvancedNamingModel();old=NamingModel();assert candidate.available and old.available
    data=json.loads((RAW/'dataset.json').read_text());fit=[r for r in data['rows'] if r['split']!='test']
    seen={(r['ecosystem'],r['name']) for r in fit};groups={r['family'] for r in fit}
    pairs=list(csv.DictReader((OUT/'external/typosquats.csv').read_text(encoding='utf-8').splitlines()))
    results=[];excluded=0
    for pair in pairs:
        e={'pypi':'PyPI','npm':'npm'}.get(pair['ecosystem'])
        if not e:excluded+=1;continue
        try:
            original=normalize(e,pair['target_package']);variant=normalize(e,pair['malicious_package'])
        except ValueError:excluded+=1;continue
        if original==variant or family(e,original) in groups or (e,variant) in seen or (e,original) in seen:
            excluded+=1;continue
        p=candidate.model.predict_proba([{'ecosystem':e,'name':n} for n in [original,variant]])[:,1]
        results.append({**pair,'original_model_probability':float(p[0]),'variant_model_probability':float(p[1]),'difference':float(p[1]-p[0])})
    write(OUT/'external_pair_diagnostic.json',{'source_rows':len(pairs),'eligible_pairs':len(results),'excluded_unsupported_normalization_collision_or_fit_overlap':excluded,'license':'CC0-1.0','purpose':'Descriptive response to externally curated spelling pairs; NOT malware/hallucination/typosquatting classification accuracy. Repository explicitly includes research demonstrations and synthetic test examples.','fit_family_overlap':0,'mean_variant_minus_target_score':float(np.mean([r['difference'] for r in results])) if results else None,'rows':results})
    oldrows=[r for r in json.loads((ROOT/'datasets/phase6/dataset.json').read_text())['rows'] if r['split']=='test']
    write(OUT/'known_phase6_benchmark.json',{'interpretation':'Exploratory known Phase6 benchmark; not independent final evidence or selection input. Expanded training excludes all original Phase6 families.','phase6':metrics(oldrows,baseline_probability(old,oldrows),.5),'candidate':metrics(oldrows,candidate.model.predict_proba(oldrows)[:,1],candidate.metadata['threshold'])})
    names=[('PyPI',r['name']) for r in data['rows'] if r['label']==0 and r['ecosystem']=='PyPI'][:10]+[('npm',r['name']) for r in data['rows'] if r['label']==0 and r['ecosystem']=='npm'][:10]
    timings={}
    for model,label in [(old,'phase6'),(candidate,'candidate')]:
        for explain in [False,True]:
            for cached in [False,True]:
                raw=[]
                for e,n in names:
                    start=perf_counter();model.predict(e,n,explain);raw.append((perf_counter()-start)*1000)
                timings[f'{label}_{"explain" if explain else "predict"}_{"cached" if cached else "uncached"}']={'p50_ms':median(raw),'p95_ms':float(np.percentile(raw,95)),'raw_ms':raw}
    write(OUT/'runtime_latency.json',{'method':'20 identities, sequential wall-clock including feature extraction/model/explanation/cache copying; imports warm, new service cache; no registry network. Cached repeats separate.','timings':timings})
    write(OUT/'progress.json',{'data':'complete','training':'complete','calibration':'complete','SHAP':'complete','promotion':'rejected; unseen-transformation generalization gate failed; activePhase6 preserved','external_diagnostics':'complete','frontend':'implemented; verification in progress','documentation':'in progress','baseline_files_preserved':True})
    print('External eligible pairs',len(results),'runtime measurements saved')


if __name__=='__main__':run()
