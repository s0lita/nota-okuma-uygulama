\version "2.25.12"
#(define (frac m) (number->string (ly:moment-main m)))
#(define (nlog ctx ev fs tied)
  (let* ((st (ly:context-find ctx 'Staff)) (sc (ly:context-find ctx 'Score)) (now (ly:context-current-moment ctx)) (p (ly:event-property ev 'pitch)))
   (if (and (ly:pitch? p) st)
    (format #t "N|~a|~a|~a|~a|~a|~a|~a|~a|~a|~a|~a|~a|~a|~a\n"
      (frac now) (ly:moment-grace now) (frac (ly:event-length ev)) (ly:context-id st) (object-address st) (ly:pitch-steps p) (ly:pitch-alteration p)
      fs tied (ly:context-property ctx 'currentBarNumber) (let ((mp (ly:context-property ctx 'measurePosition))) (if (ly:moment? mp) (frac mp) mp))
      (ly:context-property ctx 'timeSignatureFraction (ly:context-property ctx 'timeSignature)) (ly:context-property st 'keyAlterations) (let ((t (ly:context-property ctx 'tempoWholesPerMinute))) (if (ly:moment? t) (frac t) t))))))
#(define (note-logger ctx)
  (let ((ns '()) (fs '()) (tie #f))
   (make-engraver
    (listeners
     ((note-event e ev) (set! ns (cons ev ns)))
     ((fingering-event e ev) (set! fs (cons (ly:event-property ev 'digit) fs)))
     ((tie-event e ev) (set! tie #t)))
    ((stop-translation-timestep e)
      (for-each (lambda (ev)
        (let* ((a (ly:event-property ev 'articulations '())) (f (filter-map (lambda (x) (and (ly:in-event-class? x 'fingering-event) (ly:event-property x 'digit))) a)) (t (any (lambda (x) (ly:in-event-class? x 'tie-event)) a)))
         (nlog ctx ev (if (null? f) (if (= (length ns) 1) fs '()) f) (or tie t)))) (reverse ns))
      (set! ns '()) (set! fs '()) (set! tie #f)))))
#(define (rep-logger ctx)
  (make-engraver
   ((process-music e) (let ((r (ly:context-property ctx 'repeatCommands '()))) (if (pair? r) (format #t "R|~a|~a|~s\n" (frac (ly:context-current-moment ctx)) (ly:context-property ctx 'currentBarNumber) (map (lambda (x) (if (pair? x) (list (car x) (let ((v (cadr x))) (cond ((string? v) v) ((not v) #f) (else (markup->string v))))) x)) r)))))
   ((initialize e) (format #t "S|~a\n" (object-address ctx)))))
\layout { \context { \Voice \consists #note-logger } \context { \Score \consists #rep-logger } }
