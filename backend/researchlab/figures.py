"""Standalone publication figures from recorded JSON; no invented metrics."""
import json

import matplotlib

matplotlib.use('Agg')
import matplotlib.pyplot as plt

from .acquire import RESULTS


def main():
    folder = RESULTS / 'figures'; folder.mkdir(parents=True, exist_ok=True)
    audit = json.loads((RESULTS / 'dataset_audit.json').read_text())
    registry = json.loads((RESULTS / 'registry_revalidation.json').read_text())
    study = json.loads((RESULTS / 'advisory_evaluation.json').read_text())
    plt.rcParams.update({'font.size': 10, 'axes.spines.top': False, 'axes.spines.right': False})
    fig, axes = plt.subplots(1, 2, figsize=(10, 4), layout='constrained')
    axes[0].bar(['Reported missing', 'Not flagged missing'], [audit['class_distribution_unique'][k] for k in ['source_reported_missing', 'source_not_reported_missing']], color=['#c2410c', '#0e7490'])
    axes[0].set(title=f"Historical source labels ({audit['unique_canonical_candidates']} candidates)", ylabel='Distinct names')
    axes[1].bar(['Found', 'Absent', 'Uncertain'], [registry['current_counts'].get(k, 0) for k in ['exists', 'not_found_public', 'unknown']], color=['#0e7490', '#c2410c', '#6d28d9'])
    axes[1].set(title=f"Current PyPI-candidate observations ({registry['eligible']})", ylabel='Candidate names')
    fig.suptitle('Descriptive observations; not maliciousness labels or classifier accuracy')
    fig.savefig(folder / 'dataset_and_registry.png', dpi=180); fig.savefig(folder / 'dataset_and_registry.svg'); plt.close(fig)
    fig, axes = plt.subplots(1, 2, figsize=(10, 4), layout='constrained')
    systems = study['systems']; x = list(range(len(systems)))
    axes[0].bar([n - .18 for n in x], [s['latency']['cold']['p50_ms'] for s in systems], width=.36, label='Application cold', color='#0e7490')
    axes[0].bar([n + .18 for n in x], [s['latency']['warm']['p50_ms'] for s in systems], width=.36, label='Application warm', color='#6d28d9')
    axes[0].set_xticks(x, ['Registry', 'Registry + OSV', 'Evidence + rules']); axes[0].set(ylabel='Median ms', title='Three paired repetitions per strategy'); axes[0].legend()
    matrix = systems[-1]['metrics']['confusion_matrix']; axes[1].imshow(matrix, cmap='Blues', vmin=0)
    for i in range(2):
        for j in range(3): axes[1].text(j, i, str(matrix[i][j]), ha='center', va='center', color='white' if matrix[i][j] > 4 else 'black')
    axes[1].set_xticks([0, 1, 2], ['Negative', 'Positive', 'Unknown']); axes[1].set_yticks([0, 1], ['Not affected', 'Affected'])
    axes[1].set(title=f"Hybrid: {study['cases']} source-boundary cases", xlabel='Decision', ylabel='Source truth')
    fig.suptitle('Small correlated retrieval pilot; not general security detection accuracy')
    fig.savefig(folder / 'strategy_pilot.png', dpi=180); fig.savefig(folder / 'strategy_pilot.svg'); plt.close(fig)
    print('Saved four reproducible PNG/SVG figures to', folder)


if __name__ == '__main__':
    main()
