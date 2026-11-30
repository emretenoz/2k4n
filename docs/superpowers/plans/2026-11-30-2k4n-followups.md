# 2k4n — ertelenen küçük iyileştirmeler

Görev incelemelerinde ve son incelemede bulunan, yayını engellemeyen küçük kusurlar (2026-11-30).

Task 2: minor (deferred): separator/unmapped-digit evasion (s i k t i r, si2ktir) — word-based filter limit
Task 2: minor (deferred): ALLOW startsWith lets compound like götürsiktir pass (theoretical)
Task 2: minor (deferred): 'bizim müdür' fallback taste call
Task 2: minor (deferred, FINAL REVIEW SHOULD TRIAGE): sikik/sikim/sikiş roots removed after fold → those common forms pass; cheap fix = second match on unfolded normalize output for dotted-i roots
Task 2: minor (deferred): fold false positives picasso/gotham/pustu; short roots got/pic over-broad
Task 3: minor (deferred): buildSentence tolerates undefined/empty parts — Lobby (T4) must always supply text (fallbacks)
Task 3: minor (deferred): codes Set grows unbounded over process life (acceptable; 8 bytes/code)
Task 4: minor (deferred, FINAL REVIEW SHOULD TRIAGE): fallback part reportable as if authored by target (lobby.js:218)
Task 4: minor (deferred, FINAL REVIEW SHOULD TRIAGE): submitAnswer doesn't check player still in lobby (lobby.js:158) — socket layer (T6) must drop kicked sockets
Task 4: minor (deferred, FINAL REVIEW SHOULD TRIAGE): allSubmitted counts removed players' parts → round can't end early after a kick (lobby.js:168)
Task 4: minor (deferred): constructor rand ignored; dismissReport unknown id no-op; misleading test name test:366
Task 5: minor (deferred): sweep stale snapshot (lobby closed by another callback still processed) — manager.js:90
Task 5: minor (deferred): limiter re-blocks immediately if blockMs < windowMs (our configs: 10m/10m OK) ; lazy-only key pruning
Task 5: minor (deferred): weak tests (double scheduleRoundEnd, hit-while-blocked not extending); round timers not unref'd
Task 5: minor (deferred): #safe calls fn unbound; spies restored without finally; endRoundNow external call not guarded (socket layer T6 should catch)
Task 6: minor (deferred, T11 MUST HANDLE): XFF first-value trust — compose must not publish 4190; verify Traefik forwardedHeaders not insecure
Task 6: minor (deferred, FINAL REVIEW SHOULD TRIAGE): replaced pending request (same clientId new tab) leaves old tab waiting forever
Task 6: minor (deferred, FINAL REVIEW SHOULD TRIAGE): SIGTERM shutdown may hang on keep-alive; add forced exit timeout
Task 6: minor (deferred): non-string code → BAD_REQUEST not counted; error handler text; host:close test pending ack unasserted
Task 7: minor (deferred): Notice h1 role=status overrides heading; leave() on TIMEOUT still goes home; duplicated tab takeover silent; setBusy after unmount
Task 8: minor (deferred, FINAL REVIEW SHOULD TRIAGE): NOT_FOUND on kick/ban race shows "Bu kodla açık bir lobi yok." (M1)
Task 8: minor (deferred): focus lost after ban (M2); Dialog overflow restore with overlapping dialogs (M3); seconds picker stale (M4); single assertive toast region (M5); aria-label on span (M6); "Bağlantı koptu" vs "Bağlantısı koptu" (M7); toast covers segments at 360 (M8)
Task 9: minor (deferred, FINAL REVIEW SHOULD TRIAGE): stale display one round-trip after send (Writing.jsx:491) — form visible / old answer shown
Task 9: minor (deferred): edit draft lost at time-up; "10 saniye kaldı" on reload; chatty progress live region; late joiner sentence not announced; desktop scrollIntoView jump (Reveal.jsx:306); ref mutated in render (App.jsx:44); aria label "Nerede? cevabın"
Task 11: minor (deferred): no deploy lock; app.yedek-* retention; ssh -n
Task 11: minor (deferred): 2k4n:next tag lingers; dangling images never pruned (disk over time)
Final: minor (deferred): ASCII collision sikti/sikiyor/sikisik rejected; outsider can fill 20 pending requests; resume ack-timeout retry → BAD_REQUEST clears session; sweep-removed player doesn't trigger early round end
Final: minor (deferred): ASCII collision sikti/sikiyor/sikisik rejected; outsider can fill 20 pending requests; resume ack-timeout retry → BAD_REQUEST clears session; sweep-removed player doesn't trigger early round end
