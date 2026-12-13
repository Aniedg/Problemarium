<template>
	<div
		v-if="workspace.comparePair"
		class="modal fade show d-block"
		tabindex="-1"
		role="dialog"
		style="background: rgba(0, 0, 0, 0.55);"
		@click.self="Workspace.closeComparison()"
	>
		<div class="modal-dialog modal-xl modal-dialog-scrollable">
			<div class="modal-content">
				<div class="modal-header">
					<h5 class="modal-title">
						<i class="fa-solid fa-code-compare me-2"/>Version Comparison
					</h5>
					<button type="button" class="btn-close" aria-label="Close" @click="Workspace.closeComparison()"/>
				</div>
				<div class="modal-body">
					<div class="d-flex flex-wrap gap-3 mb-3 small align-items-center">
						<span class="badge bg-success bg-opacity-75">Added ({{ diff.board.added.length }})</span>
						<span class="badge bg-danger bg-opacity-75">Removed ({{ diff.board.removed.length }})</span>
						<span class="badge bg-warning text-dark">Moved ({{ diff.board.moved.length }})</span>
					</div>

					<div class="row g-3 mb-4">
						<div class="col-md-6">
							<div class="card h-100">
								<div class="card-header fw-semibold d-flex justify-content-between align-items-center">
									<span>{{ workspace.comparePair.leftLabel }}</span>
									<span class="badge bg-secondary">{{ workspace.comparePair.left.stipulation || "No stip" }}</span>
								</div>
								<div class="card-body text-center">
									<div class="compare-board-wrap d-inline-block position-relative">
										<img
											:fen="workspace.comparePair.left.fen"
											data-border="0"
											data-coordinates="false"
											data-size="38"
											class="compare-board-img"
										>
										<div
											class="compare-grid-overlay"
											:style="gridStyle"
										>
											<div
												v-for="idx in totalSquares"
												:key="idx"
												class="compare-sq"
												:class="leftHighlightClass(idx - 1)"
											/>
										</div>
									</div>
									<div class="mt-2 small font-monospace text-muted text-break">
										{{ workspace.comparePair.left.fen }}
									</div>
								</div>
							</div>
						</div>

						<div class="col-md-6">
							<div class="card h-100">
								<div class="card-header fw-semibold d-flex justify-content-between align-items-center">
									<span>{{ workspace.comparePair.rightLabel }}</span>
									<span class="badge bg-primary">{{ workspace.comparePair.right.stipulation || "No stip" }}</span>
								</div>
								<div class="card-body text-center">
									<div class="compare-board-wrap d-inline-block position-relative">
										<img
											:fen="workspace.comparePair.right.fen"
											data-border="0"
											data-coordinates="false"
											data-size="38"
											class="compare-board-img"
										>
										<div
											class="compare-grid-overlay"
											:style="gridStyle"
										>
											<div
												v-for="idx in totalSquares"
												:key="idx"
												class="compare-sq"
												:class="rightHighlightClass(idx - 1)"
											/>
										</div>
									</div>
									<div class="mt-2 small font-monospace text-muted text-break">
										{{ workspace.comparePair.right.fen }}
									</div>
								</div>
							</div>
						</div>
					</div>

					<div v-if="diff.board.moved.length || diff.board.added.length || diff.board.removed.length" class="mb-4">
						<h6 class="fw-semibold mb-2">Piece Changes</h6>
						<div class="d-flex flex-wrap gap-2 small">
							<span
								v-for="m in diff.board.moved"
								:key="`m-${m.fromIndex}-${m.toIndex}`"
								class="badge bg-warning text-dark"
							>
								{{ m.piece }}: {{ m.fromSquare }} &rarr; {{ m.toSquare }}
							</span>
							<span
								v-for="a in diff.board.added"
								:key="`a-${a.index}`"
								class="badge bg-success"
							>
								+ {{ a.piece }} @ {{ a.square }}
							</span>
							<span
								v-for="r in diff.board.removed"
								:key="`r-${r.index}`"
								class="badge bg-danger"
							>
								&minus; {{ r.piece }} @ {{ r.square }}
							</span>
						</div>
					</div>

					<div>
						<h6 class="fw-semibold mb-2">Metadata &amp; Solver Changes</h6>
						<div v-if="!diff.metadata.length" class="text-muted small">
							No metadata, Popeye input, or solution differences.
						</div>
						<div v-else class="table-responsive">
							<table class="table table-sm table-bordered align-middle small mb-0">
								<thead>
									<tr>
										<th style="width: 15%;">Field</th>
										<th style="width: 42.5%;">{{ workspace.comparePair.leftLabel }}</th>
										<th style="width: 42.5%;">{{ workspace.comparePair.rightLabel }}</th>
									</tr>
								</thead>
								<tbody>
									<tr v-for="row in diff.metadata" :key="row.field">
										<td class="fw-semibold">{{ row.field }}</td>
										<td><pre class="mb-0 diff-pre">{{ row.before || "—" }}</pre></td>
										<td><pre class="mb-0 diff-pre">{{ row.after || "—" }}</pre></td>
									</tr>
								</tbody>
							</table>
						</div>
					</div>
				</div>
				<div class="modal-footer">
					<button type="button" class="btn btn-secondary" @click="Workspace.closeComparison()">Close</button>
				</div>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
	import { computed } from "vue";

	import { diffSnapshots } from "app/tools/library/diff";
	import { Workspace, workspace } from "app/tools/library/workspace";

	const diff = computed(() => {
		const pair = workspace.comparePair!;
		return diffSnapshots(pair.left, pair.right);
	});

	const totalSquares = computed(() => diff.value.board.width * diff.value.board.height);

	const gridStyle = computed(() => ({
		gridTemplateColumns: `repeat(${diff.value.board.width}, 1fr)`,
		gridTemplateRows: `repeat(${diff.value.board.height}, 1fr)`,
	}));

	function leftHighlightClass(idx: number): string {
		const kind = diff.value.board.leftHighlights[idx];
		if(kind === "removed") return "sq-removed";
		if(kind === "moved-from") return "sq-moved";
		return "";
	}

	function rightHighlightClass(idx: number): string {
		const kind = diff.value.board.rightHighlights[idx];
		if(kind === "added") return "sq-added";
		if(kind === "moved-to") return "sq-moved";
		return "";
	}
</script>
