// Pixel coordinates in the uncropped 1672 × 941 lot-rest.webp portrait.
// Share the exposed ear curves so their edges meet the moving silhouette exactly.
const leftRim = `
  C 394 201 395 191 398 181
  C 397 164 399 145 404 127
  C 408 113 413 103 422 103
  C 433 102 442 111 451 122
  C 463 137 470 152 481 168`;

const rightRim = `
  C 633 202 649 193 667 185
  C 683 178 702 171 712 176
  C 719 180 718 191 714 203
  C 708 223 698 242 685 259
  C 681 271 675 283 671 295`;

export const lotRig = {
  silhouette: `M 392 209 ${leftRim}
    C 488 172 491 176 499 177
    Q 510 177 520 184
    Q 533 190 543 192
    C 554 197 568 199 578 202
    C 589 201 596 198 604 202
    Q 609 205 614 205 ${rightRim}
    Q 671 306 676 317
    C 683 333 685 350 686 365
    Q 687 387 682 402
    C 681 415 675 429 670 443
    Q 667 453 666 466
    C 675 475 686 484 696 491
    Q 706 494 705 510
    C 718 521 729 536 735 553
    C 747 573 761 591 768 608
    Q 771 614 764 617
    C 748 627 708 633 681 643
    C 627 664 570 698 507 681
    C 486 672 495 612 482 575
    Q 461 552 409 564
    C 407 538 390 510 366 499
    C 333 483 302 479 272 482
    C 235 485 234 465 259 451
    Q 263 437 276 436
    Q 289 425 305 417
    Q 309 402 319 392
    C 314 368 316 345 320 324
    C 325 301 336 281 350 263
    C 363 247 378 233 387 222
    Q 390 217 392 209 Z`,
  // Open strokes from the cheek overlap out to the tips, in portrait pixels.
  whiskers: `M 348 286 C 334 284 319 282 308 273
    M 336 310.3 C 320 308.2 299 310.7 284 304
    M 329 346.4 C 301 348.4 268 356 245 363.9
    M 329 370.5 Q 302 377 286 386.6
    M 329 373.1 C 300 381.3 271 396.4 256.5 414.5
    M 674.5 357.2 Q 689 363.6 700 370
    M 670.5 395.7 C 686 401.8 707 408.6 722.5 414.5
    M 663 427.7 C 694 445 720 471 737 475.4
    M 658.5 449.1 C 668 458.2 681 461.5 687 469.5
    C 699 476.2 717 487.5 722 495.8
    M 659 449.7 Q 674 461.5 681 474
    M 658.5 449.1 C 672 459.7 692.5 464.3 694.5 489.4`,
  head: [505, 332, 186, 151],
  neck: [504, 454],
  ears: [
    {
      side: -1,
      base: [445.5, 210.5],
      tip: [422, 103],
      width: 99.7,
      outline: `M 397 222 Q 393 220 392 209 ${leftRim}
        Q 488 178 494 199
        Q 445 214 397 222 Z`,
    },
    {
      side: 1,
      base: [629.5, 274],
      tip: [712, 176],
      width: 94.3,
      outline: `M 594 243 Q 601 223 614 205 ${rightRim}
        Q 670 302 665 305
        Q 627 277 594 243 Z`,
    },
  ],
  chest: [516, 591, 199, 173],
  // Only this paw bears weight. The other rests on a bundle of bamboo.
  paws: [{
    palm: [642, 712, 70, 75],
    shoulder: [666, 578, 60, 102],
    contact: { x: 635, y: 801, radius: 61, rise: 12, stop: 811 },
  }],
  // Only flex the back of the gripping paw. Its last moving mesh row
  // is y=552, leaving a fixed band of fur above the red bamboo tips.
  grip: {
    wrist: [390, 478], fingers: [439, 538], farEdge: 485,
    shoulder: [324, 475, 61, 49], palm: [312, 513, 72, 46],
  },
} as const;
