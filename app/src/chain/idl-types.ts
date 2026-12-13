/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/clashy.json`.
 */
export type Clashy = {
  "address": "FQKy8fTDjciqwzTfo5Ae7Qt6iT3Fi9fhtY6aR2gg1wdS",
  "metadata": {
    "name": "clashy",
    "version": "0.1.0",
    "spec": "0.1.0",
    "description": "Clashy: PvP trading games (knockout duels, clans, clan wars, tournaments) on MagicBlock Ephemeral Rollups"
  },
  "instructions": [
    {
      "name": "abandonPrivateDuel",
      "docs": [
        "TEE rollup, anyone: a private duel whose picks were never both locked (the setup and reveal windows are over)",
        "ends as a draw and goes home with its Picks; the settle Magic Action refunds both stakes, no rake."
      ],
      "discriminator": [
        198,
        48,
        72,
        202,
        126,
        34,
        147,
        79
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "duel",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  117,
                  101,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "duel.creator",
                "account": "duel"
              },
              {
                "kind": "account",
                "path": "duel.nonce",
                "account": "duel"
              }
            ]
          }
        },
        {
          "name": "pickA",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  105,
                  99,
                  107
                ]
              },
              {
                "kind": "account",
                "path": "duel"
              },
              {
                "kind": "account",
                "path": "duel.creator",
                "account": "duel"
              }
            ]
          }
        },
        {
          "name": "pickB",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  105,
                  99,
                  107
                ]
              },
              {
                "kind": "account",
                "path": "duel"
              },
              {
                "kind": "account",
                "path": "duel.joiner",
                "account": "duel"
              }
            ]
          }
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        },
        {
          "name": "magicContext",
          "writable": true,
          "address": "MagicContext1111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "abortDuel",
      "docs": [
        "Anyone can end a duel that matched but never reached the rollup within DUEL_SETUP_SECS (a seed,",
        "pick or VRF answer never came). If both picks were committed and only one player revealed, the",
        "other forfeits: the revealer takes the pot minus rake. Otherwise both stakes are refunded."
      ],
      "discriminator": [
        207,
        7,
        124,
        8,
        239,
        20,
        114,
        226
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "duel",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  117,
                  101,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "duel.creator",
                "account": "duel"
              },
              {
                "kind": "account",
                "path": "duel.nonce",
                "account": "duel"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "duel"
              }
            ]
          }
        },
        {
          "name": "auth",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  117,
                  116,
                  104
                ]
              }
            ]
          }
        },
        {
          "name": "creatorUsdc",
          "writable": true
        },
        {
          "name": "joinerUsdc",
          "writable": true
        },
        {
          "name": "treasury",
          "writable": true
        },
        {
          "name": "rentPayer",
          "writable": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": []
    },
    {
      "name": "acceptAdmin",
      "docs": [
        "Step 2 of 2: the named key signs to take the admin role."
      ],
      "discriminator": [
        112,
        42,
        45,
        90,
        116,
        181,
        13,
        170
      ],
      "accounts": [
        {
          "name": "newAdmin",
          "signer": true
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "guard",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  117,
                  97,
                  114,
                  100
                ]
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "acceptWar",
      "docs": [
        "Round 3 (R3-1): B's captain accepts after the notice period. Both captains must have served their tenure, A's",
        "captain must be the one who declared, and neither captain may hold shares in the other squad. No money moves here:",
        "the stake each side puts at risk is the smallest of the two sides' enlisted amounts and the declared stake (each",
        "side's excess comes back to its tickets at settlement), and both sides need at least MIN_STAKE enlisted. The war",
        "goes live now. Round 4: the roster is closed by then (`roster_closes`), so nobody pulls a ticket out from under",
        "the acceptance, and from now on neither squad's captaincy can change."
      ],
      "discriminator": [
        135,
        176,
        251,
        103,
        14,
        85,
        2,
        189
      ],
      "accounts": [
        {
          "name": "captain",
          "signer": true
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "clanA",
          "writable": true
        },
        {
          "name": "clanB",
          "writable": true
        },
        {
          "name": "guard",
          "docs": [
            "Pending admin changes (a rake rise can't land inside a war; a due one is applied here) and the squad rules."
          ],
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  117,
                  97,
                  114,
                  100
                ]
              }
            ]
          }
        },
        {
          "name": "war",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  119,
                  97,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "war.clan_a",
                "account": "war"
              },
              {
                "kind": "account",
                "path": "war.clan_b",
                "account": "war"
              },
              {
                "kind": "account",
                "path": "war.nonce",
                "account": "war"
              }
            ]
          }
        },
        {
          "name": "pool",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  119,
                  112,
                  111,
                  111,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "war"
              }
            ]
          }
        },
        {
          "name": "termA",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  113,
                  117,
                  97,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "clanA"
              }
            ]
          }
        },
        {
          "name": "termB",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  113,
                  117,
                  97,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "clanB"
              }
            ]
          }
        },
        {
          "name": "aCaptainInB",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  101,
                  109,
                  98,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "clanB"
              },
              {
                "kind": "account",
                "path": "clan_a.captain",
                "account": "clan"
              }
            ]
          }
        },
        {
          "name": "bCaptainInA",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  101,
                  109,
                  98,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "clanA"
              },
              {
                "kind": "account",
                "path": "captain"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "adminUndelegate",
      "docs": [
        "Rollup, admin: brings a delegated price feed, calls board or squad channel home to Solana, so a deployment can move",
        "them to another rollup validator (for example from a regional rollup to MagicBlock's TEE rollup). Games and",
        "money accounts are refused: only the program's own flows send those home."
      ],
      "discriminator": [
        65,
        251,
        115,
        130,
        115,
        221,
        64,
        136
      ],
      "accounts": [
        {
          "name": "authority",
          "writable": true,
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "target",
          "writable": true
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        },
        {
          "name": "magicContext",
          "writable": true,
          "address": "MagicContext1111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "applyChange",
      "docs": [
        "Anyone, once a queued change's timelock is over: applies it. `desk` is needed for desk changes and `treasury`",
        "(the new treasury's USDC account) for a treasury change. The crank and the watchdog call this for every due",
        "change (round 2, N-6), and accept_war applies a due rake change itself, so nothing waits on a person."
      ],
      "discriminator": [
        248,
        177,
        9,
        41,
        50,
        98,
        255,
        50
      ],
      "accounts": [
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "guard",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  117,
                  97,
                  114,
                  100
                ]
              }
            ]
          }
        },
        {
          "name": "desk",
          "writable": true,
          "optional": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  115,
                  107
                ]
              }
            ]
          }
        },
        {
          "name": "treasury",
          "optional": true
        }
      ],
      "args": [
        {
          "name": "slot",
          "type": "u8"
        }
      ]
    },
    {
      "name": "callRound",
      "docs": [
        "ER, player: calls up (1) or down (2) for the current round. Can be changed until the bell."
      ],
      "discriminator": [
        190,
        161,
        11,
        20,
        67,
        35,
        86,
        21
      ],
      "accounts": [
        {
          "name": "player",
          "signer": true
        },
        {
          "name": "tournament",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  111,
                  117,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "tournament.creator",
                "account": "tournament"
              },
              {
                "kind": "account",
                "path": "tournament.nonce",
                "account": "tournament"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "dir",
          "type": "u8"
        }
      ]
    },
    {
      "name": "callRoundSession",
      "docs": [
        "Rollup: call_round signed by the player's MagicBlock session key."
      ],
      "discriminator": [
        4,
        130,
        16,
        216,
        52,
        44,
        217,
        61
      ],
      "accounts": [
        {
          "name": "signer",
          "signer": true
        },
        {
          "name": "player"
        },
        {
          "name": "sessionToken"
        },
        {
          "name": "tournament",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  111,
                  117,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "tournament.creator",
                "account": "tournament"
              },
              {
                "kind": "account",
                "path": "tournament.nonce",
                "account": "tournament"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "dir",
          "type": "u8"
        }
      ]
    },
    {
      "name": "cancelChange",
      "docs": [
        "Admin: drops a queued change before it applies."
      ],
      "discriminator": [
        100,
        30,
        4,
        148,
        3,
        244,
        243,
        168
      ],
      "accounts": [
        {
          "name": "authority",
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "guard",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  117,
                  97,
                  114,
                  100
                ]
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "slot",
          "type": "u8"
        }
      ]
    },
    {
      "name": "cancelDuel",
      "docs": [
        "Refunds an unmatched duel: the creator any time, anyone after expiry. No rake."
      ],
      "discriminator": [
        83,
        124,
        224,
        237,
        235,
        44,
        38,
        57
      ],
      "accounts": [
        {
          "name": "signer",
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "duel",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  117,
                  101,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "duel.creator",
                "account": "duel"
              },
              {
                "kind": "account",
                "path": "duel.nonce",
                "account": "duel"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "duel"
              }
            ]
          }
        },
        {
          "name": "auth",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  117,
                  116,
                  104
                ]
              }
            ]
          }
        },
        {
          "name": "creatorUsdc",
          "writable": true
        },
        {
          "name": "rentPayer",
          "writable": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": []
    },
    {
      "name": "cancelProposal",
      "docs": [
        "The proposer or the captain withdraws an open proposal (audit H-1). Round 4 (R4-2): a war trade belongs to the",
        "side's tickets, so only its proposer can withdraw it, never the captain."
      ],
      "discriminator": [
        106,
        74,
        128,
        146,
        19,
        65,
        39,
        23
      ],
      "accounts": [
        {
          "name": "signer",
          "docs": [
            "The proposer or the captain."
          ],
          "signer": true
        },
        {
          "name": "clan",
          "writable": true
        },
        {
          "name": "proposal",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "cancelTournament",
      "docs": [
        "Creator cancels an unstarted tournament; remaining accounts are every player's USDC token account in join order."
      ],
      "discriminator": [
        249,
        227,
        133,
        5,
        9,
        142,
        29,
        122
      ],
      "accounts": [
        {
          "name": "signer",
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "tournament",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  111,
                  117,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "tournament.creator",
                "account": "tournament"
              },
              {
                "kind": "account",
                "path": "tournament.nonce",
                "account": "tournament"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "tournament"
              }
            ]
          }
        },
        {
          "name": "auth",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  117,
                  116,
                  104
                ]
              }
            ]
          }
        },
        {
          "name": "rentPayer",
          "writable": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": []
    },
    {
      "name": "cancelTrade",
      "docs": [
        "Solana, anyone: a trade that was opened but never delegated is cancelled after TRADE_SETUP_SECS; the stake goes",
        "back to the player and the cover to the house."
      ],
      "discriminator": [
        124,
        66,
        91,
        59,
        175,
        107,
        208,
        120
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "desk",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  115,
                  107
                ]
              }
            ]
          }
        },
        {
          "name": "trade",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  116,
                  114,
                  97,
                  100,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "trade.player",
                "account": "gameTrade"
              },
              {
                "kind": "account",
                "path": "trade.nonce",
                "account": "gameTrade"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  116,
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "trade"
              }
            ]
          }
        },
        {
          "name": "auth",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  117,
                  116,
                  104
                ]
              }
            ]
          }
        },
        {
          "name": "playerUsdc",
          "writable": true
        },
        {
          "name": "house",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  104,
                  111,
                  117,
                  115,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "rentPayer",
          "writable": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": []
    },
    {
      "name": "cancelWar",
      "docs": [
        "The declaring captain withdraws an unaccepted war, or anyone once its accept-by time has passed (audit M-3). A war",
        "declared before the round-2 upgrade holds A's stake: it goes back to the chest.",
        "Round 3 (R3-1): every ticket is then refunded in full (claim_war); with no tickets the vault and pool close now."
      ],
      "discriminator": [
        187,
        60,
        84,
        73,
        129,
        19,
        220,
        159
      ],
      "accounts": [
        {
          "name": "captain",
          "docs": [
            "Clan A's captain, or anyone once the war's accept-by time has passed."
          ],
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "clanA",
          "writable": true
        },
        {
          "name": "chestA",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  104,
                  101,
                  115,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "clanA"
              }
            ]
          }
        },
        {
          "name": "war",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  119,
                  97,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "war.clan_a",
                "account": "war"
              },
              {
                "kind": "account",
                "path": "war.clan_b",
                "account": "war"
              },
              {
                "kind": "account",
                "path": "war.nonce",
                "account": "war"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "war"
              }
            ]
          }
        },
        {
          "name": "auth",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  117,
                  116,
                  104
                ]
              }
            ]
          }
        },
        {
          "name": "rentPayer",
          "writable": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "pool",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  119,
                  112,
                  111,
                  111,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "war"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "checkDuel",
      "docs": [
        "ER, the backup crank only (round 3, R3-2: a player can no longer pick the moment a duel is scored). It applies the",
        "same rule as the scheduled tick: before the bell a knockout ends the duel; at the bell only a price published right",
        "after the bell scores it; past the bell window it is voided. Its first checks set the entry (R3-6)."
      ],
      "discriminator": [
        80,
        53,
        189,
        167,
        56,
        85,
        219,
        49
      ],
      "accounts": [
        {
          "name": "payer",
          "docs": [
            "Round 3 (R3-2): the crank (the backup scorer) only."
          ],
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "duel",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  117,
                  101,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "duel.creator",
                "account": "duel"
              },
              {
                "kind": "account",
                "path": "duel.nonce",
                "account": "duel"
              }
            ]
          }
        },
        {
          "name": "price"
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        },
        {
          "name": "magicContext",
          "writable": true,
          "address": "MagicContext1111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "checkTrade",
      "docs": [
        "Rollup, the backup crank only (round 3: knockouts happen at the scheduled ticks' prices, never at a moment a",
        "third party picks): knocks out a perp whose live price is at -100%. It never scores a trade at the bell: that is",
        "the crank's tick, at the bell (audit C-1). Otherwise, or while the trade waits for its entry, it does nothing."
      ],
      "discriminator": [
        25,
        139,
        45,
        115,
        219,
        167,
        32,
        249
      ],
      "accounts": [
        {
          "name": "payer",
          "docs": [
            "Round 3: the crank (the backup scorer) only."
          ],
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "desk",
          "docs": [
            "The edge and the trade's price account; the desk stays on Solana and is cloned read-only into the rollup."
          ],
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  115,
                  107
                ]
              }
            ]
          }
        },
        {
          "name": "trade",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  116,
                  114,
                  97,
                  100,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "trade.player",
                "account": "gameTrade"
              },
              {
                "kind": "account",
                "path": "trade.nonce",
                "account": "gameTrade"
              }
            ]
          }
        },
        {
          "name": "price"
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        },
        {
          "name": "magicContext",
          "writable": true,
          "address": "MagicContext1111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "claimCaptain",
      "docs": [
        "A member holding over half of the chest's shares takes the captaincy (a vanished captain can't strand a squad).",
        "Round 2 (N-1): the claim is recorded, and the new captain can't declare or accept a war until their tenure has run,",
        "so a same-transaction deposit buys a title with no power over the chest; members see it and can withdraw.",
        "Round 4 (R4-1): never while the squad is in a war (the judge's PoC-E bought the captaincy mid-war). A captain has",
        "no say over war trades anyway; the freeze keeps the squad's leadership what its members saw when they enlisted.",
        "Round 5 (R5-4): frozen from the declaration, not only from the acceptance: the judge's PoC-G bought the emptied",
        "chest (members' shares had gone into tickets) for 1 USDC during the notice, took the captaincy and cancelled the war."
      ],
      "discriminator": [
        126,
        244,
        186,
        140,
        103,
        18,
        119,
        151
      ],
      "accounts": [
        {
          "name": "signer",
          "signer": true
        },
        {
          "name": "clan",
          "writable": true
        },
        {
          "name": "newCaptain",
          "docs": [
            "The new captain's membership in this squad."
          ],
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  101,
                  109,
                  98,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "clan"
              },
              {
                "kind": "account",
                "path": "new_captain.wallet",
                "account": "member"
              }
            ]
          }
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "term",
          "docs": [
            "The squad's captaincy record (round 2, N-1): who is captain and since when."
          ],
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  113,
                  117,
                  97,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "clan"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "claimWar",
      "docs": [
        "Round 3 (R3-1): pays out one ticket. While the war is only declared, its owner takes it back in full (they changed",
        "their mind before anything was at stake). After a settlement, each side's tickets share that side's payout pro rata;",
        "after a cancel or a void, every ticket gets its own amount back. Then anyone may claim it (the money goes to the",
        "ticket owner's own USDC account), so the crank can sweep. The last claim closes the vault and the pool.",
        "Round 4 (R4-6): taking a ticket back while the war is declared works only until the roster closes (the end of the",
        "notice), never while or right before the war is accepted; pass the war after the listed accounts. A war never",
        "accepted is cancelled by anyone once its accept-by time has passed, and then every ticket is refunded."
      ],
      "discriminator": [
        54,
        43,
        73,
        141,
        255,
        117,
        25,
        4
      ],
      "accounts": [
        {
          "name": "signer",
          "docs": [
            "The ticket's owner while the war is only declared; anyone once it has settled, been cancelled or voided."
          ],
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "pool",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  119,
                  112,
                  111,
                  111,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "pool.war",
                "account": "warPool"
              }
            ]
          }
        },
        {
          "name": "ticket",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  119,
                  116,
                  105,
                  99,
                  107,
                  101,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "pool.war",
                "account": "warPool"
              },
              {
                "kind": "account",
                "path": "ticket.wallet",
                "account": "warTicket"
              }
            ]
          }
        },
        {
          "name": "ticketRentPayer",
          "writable": true
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "pool.war",
                "account": "warPool"
              }
            ]
          }
        },
        {
          "name": "auth",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  117,
                  116,
                  104
                ]
              }
            ]
          }
        },
        {
          "name": "walletUsdc",
          "docs": [
            "The ticket owner's own USDC account (payouts go nowhere else)."
          ],
          "writable": true
        },
        {
          "name": "treasury",
          "writable": true
        },
        {
          "name": "poolRentPayer",
          "writable": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": []
    },
    {
      "name": "closeClanPosition",
      "docs": [
        "Round 5 (R3-9): anyone closes a squad position closed (or marked at a war's bell) TRADE_KEEP_SECS ago; its rent goes",
        "back to whoever paid it. Its address can't be opened again (its proposal is executed for good)."
      ],
      "discriminator": [
        224,
        145,
        76,
        238,
        240,
        110,
        58,
        171
      ],
      "accounts": [
        {
          "name": "position",
          "writable": true
        },
        {
          "name": "rentPayer",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "closeDuel",
      "docs": [
        "Closes a settled or cancelled duel once it has been kept DUEL_KEEP_SECS, returning its rent to whoever paid it",
        "(the sponsor). Anyone can call it (the crank sweeps them); the vault was already closed when the duel ended."
      ],
      "discriminator": [
        206,
        171,
        112,
        150,
        214,
        78,
        213,
        196
      ],
      "accounts": [
        {
          "name": "duel",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  117,
                  101,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "duel.creator",
                "account": "duel"
              },
              {
                "kind": "account",
                "path": "duel.nonce",
                "account": "duel"
              }
            ]
          }
        },
        {
          "name": "rentPayer",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "closePick",
      "docs": [
        "Solana, anyone: closes a Pick once its duel is settled or cancelled; the rent goes back to whoever paid the duel's."
      ],
      "discriminator": [
        177,
        71,
        108,
        97,
        57,
        61,
        187,
        253
      ],
      "accounts": [
        {
          "name": "pick",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  105,
                  99,
                  107
                ]
              },
              {
                "kind": "account",
                "path": "duel"
              },
              {
                "kind": "account",
                "path": "pick.player",
                "account": "pick"
              }
            ]
          }
        },
        {
          "name": "duel",
          "relations": [
            "pick"
          ]
        },
        {
          "name": "rentPayer",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "closePosition",
      "docs": [
        "Captain closes a clan position at the oracle price; the P&L feeds the clan's score.",
        "",
        "Round 4 (R4-1, R4-3): a position opened in a war runs to the war's end. Nobody (not the captain, not anyone else)",
        "closes it during the war, so nobody picks the moment that decides the war. At the end the crank marks it at a",
        "base price published within WAR_BELL_PRICE_SECS after the end (`war_bell_ok`); if that can't happen within",
        "VOID_GRACE_SECS the war is voided (void_war) and every ticket is refunded."
      ],
      "discriminator": [
        123,
        134,
        81,
        0,
        49,
        68,
        98,
        98
      ],
      "accounts": [
        {
          "name": "closer",
          "docs": [
            "The captain; for a position of a squad in a live war, only the crank, at the war's end (round 4, R4-3)."
          ],
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "clan",
          "writable": true,
          "relations": [
            "position"
          ]
        },
        {
          "name": "position",
          "writable": true
        },
        {
          "name": "price"
        },
        {
          "name": "war",
          "docs": [
            "The clan's war, needed while the clan is in one."
          ],
          "optional": true
        }
      ],
      "args": []
    },
    {
      "name": "closeProposal",
      "docs": [
        "Round 5 (R3-9): anyone closes a proposal that is over (executed or rejected) TRADE_KEEP_SECS after its deadline;",
        "its rent goes back to whoever paid it. Its number is never reused (proposal ids only grow)."
      ],
      "discriminator": [
        213,
        178,
        139,
        19,
        50,
        191,
        82,
        245
      ],
      "accounts": [
        {
          "name": "proposal",
          "writable": true
        },
        {
          "name": "rentPayer",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "closeSquadTerm",
      "docs": [
        "Round 3 (R3-9): anyone closes a squad's captaincy record once it can no longer matter: the captain's tenure, the",
        "longest war notice and the accept window have all run since they took the role (a squad with no record counts as",
        "served). A later change of captain makes a new one."
      ],
      "discriminator": [
        84,
        175,
        150,
        91,
        226,
        68,
        120,
        173
      ],
      "accounts": [
        {
          "name": "term",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  113,
                  117,
                  97,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "term.clan",
                "account": "squadTerm"
              }
            ]
          }
        },
        {
          "name": "rentPayer",
          "writable": true
        },
        {
          "name": "guard",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  117,
                  97,
                  114,
                  100
                ]
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "closeTournament",
      "docs": [
        "Anyone (the crank sweeps them): closes a settled or cancelled Royale DUEL_KEEP_SECS after it was created or last",
        "played; its rent goes back to whoever paid it (audit H-2 / L-4)."
      ],
      "discriminator": [
        14,
        80,
        54,
        9,
        221,
        239,
        201,
        35
      ],
      "accounts": [
        {
          "name": "tournament",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  111,
                  117,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "tournament.creator",
                "account": "tournament"
              },
              {
                "kind": "account",
                "path": "tournament.nonce",
                "account": "tournament"
              }
            ]
          }
        },
        {
          "name": "rentPayer",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "closeTrade",
      "docs": [
        "Solana, anyone (the crank sweeps them): closes a settled or cancelled trade TRADE_KEEP_SECS after it ended; its",
        "rent goes back to whoever paid it (audit H-2 / L-4)."
      ],
      "discriminator": [
        161,
        199,
        69,
        82,
        9,
        63,
        203,
        42
      ],
      "accounts": [
        {
          "name": "trade",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  116,
                  114,
                  97,
                  100,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "trade.player",
                "account": "gameTrade"
              },
              {
                "kind": "account",
                "path": "trade.nonce",
                "account": "gameTrade"
              }
            ]
          }
        },
        {
          "name": "rentPayer",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "closeVote",
      "docs": [
        "Round 5 (R3-9): anyone closes a vote once its proposal is over (executed or rejected) or closed; the rent goes back",
        "to whoever paid it. Never while the proposal is open, so nobody can vote twice."
      ],
      "discriminator": [
        137,
        152,
        87,
        249,
        170,
        239,
        133,
        59
      ],
      "accounts": [
        {
          "name": "vote",
          "writable": true
        },
        {
          "name": "proposal"
        },
        {
          "name": "rentPayer",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "closeVoteLock",
      "docs": [
        "Round 3 (R3-9): anyone closes a member's vote lock once its last vote has closed; the rent goes back to whoever",
        "paid it (the sponsor). A later vote makes a new one."
      ],
      "discriminator": [
        222,
        44,
        67,
        211,
        38,
        39,
        59,
        91
      ],
      "accounts": [
        {
          "name": "voteLock",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  108,
                  111,
                  99,
                  107
                ]
              },
              {
                "kind": "account",
                "path": "vote_lock.clan",
                "account": "voteLock"
              },
              {
                "kind": "account",
                "path": "vote_lock.wallet",
                "account": "voteLock"
              }
            ]
          }
        },
        {
          "name": "rentPayer",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "closeWar",
      "docs": [
        "Anyone (the crank sweeps them): closes a settled or cancelled war DUEL_KEEP_SECS after it ended; its rent goes back",
        "to whoever paid it (audit H-2 / L-4)."
      ],
      "discriminator": [
        239,
        154,
        200,
        93,
        31,
        72,
        102,
        63
      ],
      "accounts": [
        {
          "name": "war",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  119,
                  97,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "war.clan_a",
                "account": "war"
              },
              {
                "kind": "account",
                "path": "war.clan_b",
                "account": "war"
              },
              {
                "kind": "account",
                "path": "war.nonce",
                "account": "war"
              }
            ]
          }
        },
        {
          "name": "rentPayer",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "coinRollCallback",
      "docs": [
        "VRF callback (only the VRF program can call it): picks the coin from the duel's pool."
      ],
      "discriminator": [
        245,
        14,
        83,
        54,
        90,
        243,
        243,
        255
      ],
      "accounts": [
        {
          "name": "vrfProgramIdentity",
          "docs": [
            "MagicBlock VRF's scoped identity for this program: only the VRF program can sign as it."
          ],
          "signer": true,
          "address": "EAAMAmEn2AtnTg1tbuEHCMDNXGiJX49YULfZxHyV9iMh"
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "duel",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  117,
                  101,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "duel.creator",
                "account": "duel"
              },
              {
                "kind": "account",
                "path": "duel.nonce",
                "account": "duel"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "randomness",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    },
    {
      "name": "commitPick",
      "docs": [
        "Seals a pick: hash = sha256(side || leverage_le || salt)."
      ],
      "discriminator": [
        65,
        84,
        23,
        115,
        143,
        214,
        142,
        210
      ],
      "accounts": [
        {
          "name": "signer",
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "duel",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  117,
                  101,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "duel.creator",
                "account": "duel"
              },
              {
                "kind": "account",
                "path": "duel.nonce",
                "account": "duel"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "hash",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    },
    {
      "name": "createClan",
      "discriminator": [
        89,
        254,
        237,
        205,
        249,
        101,
        142,
        223
      ],
      "accounts": [
        {
          "name": "founder",
          "signer": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "player",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  108,
                  97,
                  121,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "founder"
              }
            ]
          }
        },
        {
          "name": "clan",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  108,
                  97,
                  110
                ]
              },
              {
                "kind": "arg",
                "path": "name"
              }
            ]
          }
        },
        {
          "name": "usdcMint"
        },
        {
          "name": "auth",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  117,
                  116,
                  104
                ]
              }
            ]
          }
        },
        {
          "name": "chest",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  104,
                  101,
                  115,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "clan"
              }
            ]
          }
        },
        {
          "name": "member",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  101,
                  109,
                  98,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "clan"
              },
              {
                "kind": "account",
                "path": "founder"
              }
            ]
          }
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "name",
          "type": "string"
        },
        {
          "name": "crest",
          "type": "u8"
        }
      ]
    },
    {
      "name": "createProfile",
      "docs": [
        "A player's handle and avatar. The handle account makes names unique."
      ],
      "discriminator": [
        225,
        205,
        234,
        143,
        17,
        186,
        50,
        220
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "profile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  102,
                  105,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              }
            ]
          }
        },
        {
          "name": "handle",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  104,
                  97,
                  110,
                  100,
                  108,
                  101
                ]
              },
              {
                "kind": "arg",
                "path": "name"
              }
            ]
          }
        },
        {
          "name": "registry",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  101,
                  103,
                  105,
                  115,
                  116,
                  114,
                  121
                ]
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "name",
          "type": "string"
        },
        {
          "name": "avatar",
          "type": "u8"
        }
      ]
    },
    {
      "name": "createTournament",
      "discriminator": [
        158,
        137,
        233,
        231,
        73,
        132,
        191,
        68
      ],
      "accounts": [
        {
          "name": "creator",
          "signer": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "profile",
          "docs": [
            "Audit H-2: only a player with a profile can open a Royale lobby (the sponsor pays its rent)."
          ],
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  102,
                  105,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "creator"
              }
            ]
          }
        },
        {
          "name": "tournament",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  111,
                  117,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "creator"
              },
              {
                "kind": "arg",
                "path": "nonce"
              }
            ]
          }
        },
        {
          "name": "usdcMint"
        },
        {
          "name": "auth",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  117,
                  116,
                  104
                ]
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "tournament"
              }
            ]
          }
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "nonce",
          "type": "u64"
        },
        {
          "name": "entry",
          "type": "u64"
        },
        {
          "name": "maxPlayers",
          "type": "u8"
        },
        {
          "name": "coin",
          "type": "u8"
        },
        {
          "name": "startLives",
          "type": "u8"
        },
        {
          "name": "maxRounds",
          "type": "u16"
        },
        {
          "name": "roundSecs",
          "type": "u32"
        }
      ]
    },
    {
      "name": "declareWar",
      "docs": [
        "Round 3 (R3-1): a war stakes only what members **enlist**. Declaring moves no money and needs no majority: the",
        "captain (past their tenure) proposes a fight and the most each side may put at risk (`stake`). Members who don't",
        "enlist risk nothing and keep depositing and withdrawing as usual, through the war.",
        "Round 4 (R4-1, R4-6): the notice has two halves. In the first, members of both squads enlist (enlist_war: their",
        "own chest shares become a ticket) or take their ticket back (claim_war); in the second they can only take it back,",
        "so everyone sees the final roster before they are committed. At the end of the notice the roster closes for good,",
        "and the war can be accepted."
      ],
      "discriminator": [
        184,
        73,
        169,
        200,
        244,
        124,
        29,
        116
      ],
      "accounts": [
        {
          "name": "captain",
          "signer": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "clanA",
          "writable": true
        },
        {
          "name": "clanB"
        },
        {
          "name": "war",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  119,
                  97,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "clanA"
              },
              {
                "kind": "account",
                "path": "clanB"
              },
              {
                "kind": "arg",
                "path": "nonce"
              }
            ]
          }
        },
        {
          "name": "pool",
          "docs": [
            "Round 3 (R3-1): what each side's members enlist, and later what each side is paid."
          ],
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  119,
                  112,
                  111,
                  111,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "war"
              }
            ]
          }
        },
        {
          "name": "usdcMint"
        },
        {
          "name": "auth",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  117,
                  116,
                  104
                ]
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "war"
              }
            ]
          }
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        },
        {
          "name": "guard",
          "docs": [
            "The squad rules (captain tenure, war notice)."
          ],
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  117,
                  97,
                  114,
                  100
                ]
              }
            ]
          }
        },
        {
          "name": "termA",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  113,
                  117,
                  97,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "clanA"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "nonce",
          "type": "u64"
        },
        {
          "name": "stake",
          "type": "u64"
        },
        {
          "name": "duration",
          "type": "i64"
        }
      ]
    },
    {
      "name": "delegateBoard",
      "discriminator": [
        111,
        167,
        6,
        152,
        230,
        48,
        8,
        91
      ],
      "accounts": [
        {
          "name": "authority",
          "writable": true,
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "bufferBoard",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  98,
                  117,
                  102,
                  102,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "board"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                213,
                253,
                108,
                43,
                15,
                63,
                226,
                137,
                8,
                37,
                73,
                9,
                225,
                160,
                13,
                102,
                203,
                201,
                247,
                230,
                228,
                244,
                61,
                118,
                101,
                154,
                89,
                169,
                166,
                46,
                47,
                233
              ]
            }
          }
        },
        {
          "name": "delegationRecordBoard",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "board"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "delegationMetadataBoard",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110,
                  45,
                  109,
                  101,
                  116,
                  97,
                  100,
                  97,
                  116,
                  97
                ]
              },
              {
                "kind": "account",
                "path": "board"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "board",
          "writable": true
        },
        {
          "name": "ownerProgram",
          "address": "FQKy8fTDjciqwzTfo5Ae7Qt6iT3Fi9fhtY6aR2gg1wdS"
        },
        {
          "name": "delegationProgram",
          "address": "DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "id",
          "type": "u8"
        }
      ]
    },
    {
      "name": "delegateChannel",
      "docs": [
        "Moves a channel onto the MagicBlock rollup, where members post for free and instantly."
      ],
      "discriminator": [
        218,
        18,
        146,
        113,
        52,
        187,
        159,
        134
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "wallet",
          "signer": true
        },
        {
          "name": "member",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  101,
                  109,
                  98,
                  101,
                  114
                ]
              },
              {
                "kind": "arg",
                "path": "clan"
              },
              {
                "kind": "account",
                "path": "wallet"
              }
            ]
          }
        },
        {
          "name": "bufferChannel",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  98,
                  117,
                  102,
                  102,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "channel"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                213,
                253,
                108,
                43,
                15,
                63,
                226,
                137,
                8,
                37,
                73,
                9,
                225,
                160,
                13,
                102,
                203,
                201,
                247,
                230,
                228,
                244,
                61,
                118,
                101,
                154,
                89,
                169,
                166,
                46,
                47,
                233
              ]
            }
          }
        },
        {
          "name": "delegationRecordChannel",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "channel"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "delegationMetadataChannel",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110,
                  45,
                  109,
                  101,
                  116,
                  97,
                  100,
                  97,
                  116,
                  97
                ]
              },
              {
                "kind": "account",
                "path": "channel"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "channel",
          "writable": true
        },
        {
          "name": "ownerProgram",
          "address": "FQKy8fTDjciqwzTfo5Ae7Qt6iT3Fi9fhtY6aR2gg1wdS"
        },
        {
          "name": "delegationProgram",
          "address": "DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "clan",
          "type": "pubkey"
        },
        {
          "name": "id",
          "type": "u8"
        }
      ]
    },
    {
      "name": "delegateDuel",
      "docs": [
        "Hands the duel to the ER once both picks are revealed."
      ],
      "discriminator": [
        126,
        33,
        7,
        30,
        154,
        115,
        199,
        100
      ],
      "accounts": [
        {
          "name": "player",
          "docs": [
            "One of the duel's two players."
          ],
          "signer": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "bufferDuel",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  98,
                  117,
                  102,
                  102,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "duel"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                213,
                253,
                108,
                43,
                15,
                63,
                226,
                137,
                8,
                37,
                73,
                9,
                225,
                160,
                13,
                102,
                203,
                201,
                247,
                230,
                228,
                244,
                61,
                118,
                101,
                154,
                89,
                169,
                166,
                46,
                47,
                233
              ]
            }
          }
        },
        {
          "name": "delegationRecordDuel",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "duel"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "delegationMetadataDuel",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110,
                  45,
                  109,
                  101,
                  116,
                  97,
                  100,
                  97,
                  116,
                  97
                ]
              },
              {
                "kind": "account",
                "path": "duel"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "duel",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  117,
                  101,
                  108
                ]
              },
              {
                "kind": "arg",
                "path": "creator"
              },
              {
                "kind": "arg",
                "path": "nonce"
              }
            ]
          }
        },
        {
          "name": "ownerProgram",
          "address": "FQKy8fTDjciqwzTfo5Ae7Qt6iT3Fi9fhtY6aR2gg1wdS"
        },
        {
          "name": "delegationProgram",
          "address": "DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "creator",
          "type": "pubkey"
        },
        {
          "name": "nonce",
          "type": "u64"
        }
      ]
    },
    {
      "name": "delegateFeed",
      "discriminator": [
        60,
        208,
        248,
        25,
        136,
        243,
        106,
        82
      ],
      "accounts": [
        {
          "name": "authority",
          "writable": true,
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "bufferFeed",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  98,
                  117,
                  102,
                  102,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "feed"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                213,
                253,
                108,
                43,
                15,
                63,
                226,
                137,
                8,
                37,
                73,
                9,
                225,
                160,
                13,
                102,
                203,
                201,
                247,
                230,
                228,
                244,
                61,
                118,
                101,
                154,
                89,
                169,
                166,
                46,
                47,
                233
              ]
            }
          }
        },
        {
          "name": "delegationRecordFeed",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "feed"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "delegationMetadataFeed",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110,
                  45,
                  109,
                  101,
                  116,
                  97,
                  100,
                  97,
                  116,
                  97
                ]
              },
              {
                "kind": "account",
                "path": "feed"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "feed",
          "writable": true
        },
        {
          "name": "ownerProgram",
          "address": "FQKy8fTDjciqwzTfo5Ae7Qt6iT3Fi9fhtY6aR2gg1wdS"
        },
        {
          "name": "delegationProgram",
          "address": "DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "coin",
          "type": "u8"
        }
      ]
    },
    {
      "name": "delegateKeeper",
      "docs": [
        "Solana, admin: delegates the keeper to the pinned rollup validator (once)."
      ],
      "discriminator": [
        208,
        215,
        134,
        240,
        255,
        250,
        119,
        185
      ],
      "accounts": [
        {
          "name": "authority",
          "writable": true,
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "bufferKeeper",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  98,
                  117,
                  102,
                  102,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "keeper"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                213,
                253,
                108,
                43,
                15,
                63,
                226,
                137,
                8,
                37,
                73,
                9,
                225,
                160,
                13,
                102,
                203,
                201,
                247,
                230,
                228,
                244,
                61,
                118,
                101,
                154,
                89,
                169,
                166,
                46,
                47,
                233
              ]
            }
          }
        },
        {
          "name": "delegationRecordKeeper",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "keeper"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "delegationMetadataKeeper",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110,
                  45,
                  109,
                  101,
                  116,
                  97,
                  100,
                  97,
                  116,
                  97
                ]
              },
              {
                "kind": "account",
                "path": "keeper"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "keeper",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  107,
                  101,
                  101,
                  112,
                  101,
                  114
                ]
              }
            ]
          }
        },
        {
          "name": "ownerProgram",
          "address": "FQKy8fTDjciqwzTfo5Ae7Qt6iT3Fi9fhtY6aR2gg1wdS"
        },
        {
          "name": "delegationProgram",
          "address": "DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "delegatePrivateDuel",
      "docs": [
        "Solana, a player: hands a rolled duel and both Pick accounts to the pinned (TEE) rollup validator."
      ],
      "discriminator": [
        52,
        80,
        184,
        36,
        172,
        254,
        63,
        159
      ],
      "accounts": [
        {
          "name": "player",
          "docs": [
            "One of the duel's two players."
          ],
          "signer": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "bufferDuel",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  98,
                  117,
                  102,
                  102,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "duel"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                213,
                253,
                108,
                43,
                15,
                63,
                226,
                137,
                8,
                37,
                73,
                9,
                225,
                160,
                13,
                102,
                203,
                201,
                247,
                230,
                228,
                244,
                61,
                118,
                101,
                154,
                89,
                169,
                166,
                46,
                47,
                233
              ]
            }
          }
        },
        {
          "name": "delegationRecordDuel",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "duel"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "delegationMetadataDuel",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110,
                  45,
                  109,
                  101,
                  116,
                  97,
                  100,
                  97,
                  116,
                  97
                ]
              },
              {
                "kind": "account",
                "path": "duel"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "duel",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  117,
                  101,
                  108
                ]
              },
              {
                "kind": "arg",
                "path": "creator"
              },
              {
                "kind": "arg",
                "path": "nonce"
              }
            ]
          }
        },
        {
          "name": "bufferPickA",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  98,
                  117,
                  102,
                  102,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "pickA"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                213,
                253,
                108,
                43,
                15,
                63,
                226,
                137,
                8,
                37,
                73,
                9,
                225,
                160,
                13,
                102,
                203,
                201,
                247,
                230,
                228,
                244,
                61,
                118,
                101,
                154,
                89,
                169,
                166,
                46,
                47,
                233
              ]
            }
          }
        },
        {
          "name": "delegationRecordPickA",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "pickA"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "delegationMetadataPickA",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110,
                  45,
                  109,
                  101,
                  116,
                  97,
                  100,
                  97,
                  116,
                  97
                ]
              },
              {
                "kind": "account",
                "path": "pickA"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "pickA",
          "writable": true
        },
        {
          "name": "bufferPickB",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  98,
                  117,
                  102,
                  102,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "pickB"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                213,
                253,
                108,
                43,
                15,
                63,
                226,
                137,
                8,
                37,
                73,
                9,
                225,
                160,
                13,
                102,
                203,
                201,
                247,
                230,
                228,
                244,
                61,
                118,
                101,
                154,
                89,
                169,
                166,
                46,
                47,
                233
              ]
            }
          }
        },
        {
          "name": "delegationRecordPickB",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "pickB"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "delegationMetadataPickB",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110,
                  45,
                  109,
                  101,
                  116,
                  97,
                  100,
                  97,
                  116,
                  97
                ]
              },
              {
                "kind": "account",
                "path": "pickB"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "pickB",
          "writable": true
        },
        {
          "name": "ownerProgram",
          "address": "FQKy8fTDjciqwzTfo5Ae7Qt6iT3Fi9fhtY6aR2gg1wdS"
        },
        {
          "name": "delegationProgram",
          "address": "DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "creator",
          "type": "pubkey"
        },
        {
          "name": "nonce",
          "type": "u64"
        }
      ]
    },
    {
      "name": "delegateTournament",
      "discriminator": [
        7,
        240,
        38,
        122,
        244,
        230,
        168,
        10
      ],
      "accounts": [
        {
          "name": "host",
          "docs": [
            "The tournament's creator."
          ],
          "signer": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "bufferTournament",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  98,
                  117,
                  102,
                  102,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "tournament"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                213,
                253,
                108,
                43,
                15,
                63,
                226,
                137,
                8,
                37,
                73,
                9,
                225,
                160,
                13,
                102,
                203,
                201,
                247,
                230,
                228,
                244,
                61,
                118,
                101,
                154,
                89,
                169,
                166,
                46,
                47,
                233
              ]
            }
          }
        },
        {
          "name": "delegationRecordTournament",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "tournament"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "delegationMetadataTournament",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110,
                  45,
                  109,
                  101,
                  116,
                  97,
                  100,
                  97,
                  116,
                  97
                ]
              },
              {
                "kind": "account",
                "path": "tournament"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "tournament",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  111,
                  117,
                  114
                ]
              },
              {
                "kind": "arg",
                "path": "creator"
              },
              {
                "kind": "arg",
                "path": "nonce"
              }
            ]
          }
        },
        {
          "name": "ownerProgram",
          "address": "FQKy8fTDjciqwzTfo5Ae7Qt6iT3Fi9fhtY6aR2gg1wdS"
        },
        {
          "name": "delegationProgram",
          "address": "DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "creator",
          "type": "pubkey"
        },
        {
          "name": "nonce",
          "type": "u64"
        }
      ]
    },
    {
      "name": "delegateTrade",
      "docs": [
        "Solana, anyone: hands an open trade to the rollup validator."
      ],
      "discriminator": [
        241,
        167,
        12,
        19,
        253,
        64,
        250,
        166
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "bufferTrade",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  98,
                  117,
                  102,
                  102,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "trade"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                213,
                253,
                108,
                43,
                15,
                63,
                226,
                137,
                8,
                37,
                73,
                9,
                225,
                160,
                13,
                102,
                203,
                201,
                247,
                230,
                228,
                244,
                61,
                118,
                101,
                154,
                89,
                169,
                166,
                46,
                47,
                233
              ]
            }
          }
        },
        {
          "name": "delegationRecordTrade",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "trade"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "delegationMetadataTrade",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110,
                  45,
                  109,
                  101,
                  116,
                  97,
                  100,
                  97,
                  116,
                  97
                ]
              },
              {
                "kind": "account",
                "path": "trade"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "trade",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  116,
                  114,
                  97,
                  100,
                  101
                ]
              },
              {
                "kind": "arg",
                "path": "player"
              },
              {
                "kind": "arg",
                "path": "nonce"
              }
            ]
          }
        },
        {
          "name": "ownerProgram",
          "address": "FQKy8fTDjciqwzTfo5Ae7Qt6iT3Fi9fhtY6aR2gg1wdS"
        },
        {
          "name": "delegationProgram",
          "address": "DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "player",
          "type": "pubkey"
        },
        {
          "name": "nonce",
          "type": "u64"
        }
      ]
    },
    {
      "name": "depositChest",
      "discriminator": [
        228,
        31,
        135,
        71,
        209,
        121,
        72,
        9
      ],
      "accounts": [
        {
          "name": "wallet",
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "clan",
          "writable": true
        },
        {
          "name": "member",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  101,
                  109,
                  98,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "clan"
              },
              {
                "kind": "account",
                "path": "wallet"
              }
            ]
          }
        },
        {
          "name": "chest",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  104,
                  101,
                  115,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "clan"
              }
            ]
          }
        },
        {
          "name": "auth",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  117,
                  116,
                  104
                ]
              }
            ]
          }
        },
        {
          "name": "walletUsdc",
          "writable": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "voteLock",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  108,
                  111,
                  99,
                  107
                ]
              },
              {
                "kind": "account",
                "path": "clan"
              },
              {
                "kind": "account",
                "path": "wallet"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "amount",
          "type": "u64"
        }
      ]
    },
    {
      "name": "enlistWar",
      "docs": [
        "Round 3 (R3-1): a member of either squad puts `shares` of their own chest shares into a declared war. The shares",
        "are redeemed at the chest's price (exactly as a withdrawal) and the USDC moves into the war vault as the member's",
        "ticket; nobody else's shares move. A wallet fights on one side only.",
        "Round 4 (R4-6): open only in the first half of the notice (`enlist_closes`), and a side may enlist more than the",
        "declared stake (the stake caps what is at risk, not who may join): nobody can fill a side to lock honest members",
        "out and then pull out before the war starts. Each ticket risks the same share of itself; the rest comes back."
      ],
      "discriminator": [
        86,
        228,
        219,
        189,
        216,
        151,
        61,
        252
      ],
      "accounts": [
        {
          "name": "wallet",
          "signer": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "clan",
          "docs": [
            "The member's squad: one of the war's two."
          ],
          "writable": true
        },
        {
          "name": "member",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  101,
                  109,
                  98,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "clan"
              },
              {
                "kind": "account",
                "path": "wallet"
              }
            ]
          }
        },
        {
          "name": "chest",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  104,
                  101,
                  115,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "clan"
              }
            ]
          }
        },
        {
          "name": "war",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  119,
                  97,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "war.clan_a",
                "account": "war"
              },
              {
                "kind": "account",
                "path": "war.clan_b",
                "account": "war"
              },
              {
                "kind": "account",
                "path": "war.nonce",
                "account": "war"
              }
            ]
          }
        },
        {
          "name": "pool",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  119,
                  112,
                  111,
                  111,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "war"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "war"
              }
            ]
          }
        },
        {
          "name": "ticket",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  119,
                  116,
                  105,
                  99,
                  107,
                  101,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "war"
              },
              {
                "kind": "account",
                "path": "wallet"
              }
            ]
          }
        },
        {
          "name": "auth",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  117,
                  116,
                  104
                ]
              }
            ]
          }
        },
        {
          "name": "voteLock",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  108,
                  111,
                  99,
                  107
                ]
              },
              {
                "kind": "account",
                "path": "clan"
              },
              {
                "kind": "account",
                "path": "wallet"
              }
            ]
          }
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "shares",
          "type": "u64"
        }
      ]
    },
    {
      "name": "executeProposal",
      "docs": [
        "Captain executes a passed proposal at the oracle price: opens a scored clan position.",
        "Passed = more yes than no, and either the window closed or yes holds over half of all shares.",
        "",
        "Round 4 (R4-1/R4-2): while the squad is in a live war only its war trades open positions. A war trade is executed",
        "by any member enlisted on the squad's side (not the captain as such), before its deadline, and only once yes votes",
        "hold over half of all the tickets on that side. Pass your ticket and the war's pool ([WAR_POOL_SEED, war]) after",
        "the listed accounts.",
        "Round 5 (R5-1/R5-2/R5-3): then pass every open position of the squad (it has `positions_open` of them, all opened",
        "in this war) and, when two or more members are enlisted on the side, two of the proposal's yes votes from two",
        "different members. A war trade opens with no entry price: the crank sets it from a base price published after",
        "this execution (mark_war_entries), so nobody enters at a price they have already seen. No war trade in the war's",
        "last call (`war_trades_close`), at most WAR_MAX_POSITIONS a side, one direction per coin, and at most one",
        "full-size trade at the top leverage in total."
      ],
      "discriminator": [
        186,
        60,
        116,
        133,
        108,
        128,
        111,
        28
      ],
      "accounts": [
        {
          "name": "captain",
          "docs": [
            "The captain; for a war trade (round 4), any member enlisted on the squad's side (checked in the handler)."
          ],
          "signer": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "clan",
          "writable": true,
          "relations": [
            "proposal"
          ]
        },
        {
          "name": "proposal",
          "writable": true
        },
        {
          "name": "position",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  111,
                  115,
                  105,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "clan"
              },
              {
                "kind": "account",
                "path": "proposal.id",
                "account": "proposal"
              }
            ]
          }
        },
        {
          "name": "price"
        },
        {
          "name": "war",
          "docs": [
            "The clan's war, required while it is at war."
          ],
          "optional": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "initBaseFeed",
      "docs": [
        "A never-delegated copy of a coin's feed on Solana, for Solana-side reads (clan trades).",
        "MagicBlock sponsors only a few commits per delegated account, so the rollup feeds are not",
        "committed back; the crank writes this account directly instead."
      ],
      "discriminator": [
        108,
        243,
        12,
        77,
        150,
        200,
        67,
        134
      ],
      "accounts": [
        {
          "name": "authority",
          "writable": true,
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "feed",
          "writable": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "coin",
          "type": "u8"
        }
      ]
    },
    {
      "name": "initDesk",
      "docs": [
        "Admin: creates the desk and its house vault."
      ],
      "discriminator": [
        215,
        181,
        95,
        245,
        31,
        190,
        64,
        208
      ],
      "accounts": [
        {
          "name": "authority",
          "writable": true,
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "desk",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  115,
                  107
                ]
              }
            ]
          }
        },
        {
          "name": "usdcMint"
        },
        {
          "name": "auth",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  117,
                  116,
                  104
                ]
              }
            ]
          }
        },
        {
          "name": "house",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  104,
                  111,
                  117,
                  115,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "edgeBps",
          "type": "u16"
        },
        {
          "name": "maxMultBps",
          "type": "u32"
        }
      ]
    },
    {
      "name": "initFeed",
      "discriminator": [
        203,
        50,
        143,
        146,
        170,
        34,
        46,
        93
      ],
      "accounts": [
        {
          "name": "authority",
          "writable": true,
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "feed",
          "writable": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "coin",
          "type": "u8"
        }
      ]
    },
    {
      "name": "initGuard",
      "docs": [
        "Admin: creates the guard (the timelock queue). `delay` is at least MIN_TIMELOCK_SECS."
      ],
      "discriminator": [
        80,
        108,
        68,
        230,
        253,
        134,
        39,
        155
      ],
      "accounts": [
        {
          "name": "authority",
          "writable": true,
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "guard",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  117,
                  97,
                  114,
                  100
                ]
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "delay",
          "type": "i64"
        }
      ]
    },
    {
      "name": "initKeeper",
      "docs": [
        "Solana, admin: creates the keeper and funds it with `lamports` for Magic Action fees on the rollup."
      ],
      "discriminator": [
        157,
        247,
        141,
        221,
        166,
        211,
        227,
        101
      ],
      "accounts": [
        {
          "name": "authority",
          "writable": true,
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "keeper",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  107,
                  101,
                  101,
                  112,
                  101,
                  114
                ]
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "lamports",
          "type": "u64"
        }
      ]
    },
    {
      "name": "initPlayer",
      "discriminator": [
        114,
        27,
        219,
        144,
        50,
        15,
        228,
        66
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "player",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  108,
                  97,
                  121,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "initialize",
      "docs": [
        "Only the program's upgrade authority can initialize (audit H-3: a watcher can't front-run the deploy and own the",
        "config). It may name a different admin later with transfer_admin. The treasury must be a USDC account (audit L-5)."
      ],
      "discriminator": [
        175,
        175,
        109,
        31,
        13,
        152,
        155,
        237
      ],
      "accounts": [
        {
          "name": "authority",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "usdcMint",
          "docs": [
            "The stake currency (USDC)."
          ]
        },
        {
          "name": "auth",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  117,
                  116,
                  104
                ]
              }
            ]
          }
        },
        {
          "name": "treasuryAccount",
          "docs": [
            "The treasury's USDC account (audit L-5: a wrong treasury would brick every settlement)."
          ]
        },
        {
          "name": "program",
          "docs": [
            "Audit H-3: initialize is gated on the upgrade authority, read from the program's ProgramData."
          ],
          "address": "FQKy8fTDjciqwzTfo5Ae7Qt6iT3Fi9fhtY6aR2gg1wdS"
        },
        {
          "name": "programData",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  213,
                  253,
                  108,
                  43,
                  15,
                  63,
                  226,
                  137,
                  8,
                  37,
                  73,
                  9,
                  225,
                  160,
                  13,
                  102,
                  203,
                  201,
                  247,
                  230,
                  228,
                  244,
                  61,
                  118,
                  101,
                  154,
                  89,
                  169,
                  166,
                  46,
                  47,
                  233
                ]
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                2,
                168,
                246,
                145,
                78,
                136,
                161,
                176,
                226,
                16,
                21,
                62,
                247,
                99,
                174,
                43,
                0,
                194,
                185,
                61,
                22,
                193,
                36,
                210,
                192,
                83,
                122,
                16,
                4,
                128,
                0,
                0
              ]
            }
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "rakeBps",
          "type": "u16"
        },
        {
          "name": "vrfRequired",
          "type": "bool"
        },
        {
          "name": "crank",
          "type": "pubkey"
        },
        {
          "name": "treasury",
          "type": "pubkey"
        }
      ]
    },
    {
      "name": "joinClan",
      "discriminator": [
        218,
        113,
        190,
        239,
        4,
        91,
        106,
        206
      ],
      "accounts": [
        {
          "name": "wallet",
          "signer": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "player",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  108,
                  97,
                  121,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "wallet"
              }
            ]
          }
        },
        {
          "name": "clan",
          "writable": true
        },
        {
          "name": "member",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  101,
                  109,
                  98,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "clan"
              },
              {
                "kind": "account",
                "path": "wallet"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "joinDuel",
      "discriminator": [
        7,
        247,
        76,
        103,
        101,
        139,
        254,
        61
      ],
      "accounts": [
        {
          "name": "joiner",
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "player",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  108,
                  97,
                  121,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "joiner"
              }
            ]
          }
        },
        {
          "name": "profile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  102,
                  105,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "joiner"
              }
            ]
          }
        },
        {
          "name": "duel",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  117,
                  101,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "duel.creator",
                "account": "duel"
              },
              {
                "kind": "account",
                "path": "duel.nonce",
                "account": "duel"
              }
            ]
          }
        },
        {
          "name": "joinerUsdc",
          "writable": true
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "duel"
              }
            ]
          }
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": [
        {
          "name": "seedHash",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    },
    {
      "name": "joinTournament",
      "discriminator": [
        77,
        21,
        212,
        206,
        77,
        82,
        124,
        31
      ],
      "accounts": [
        {
          "name": "player",
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "profile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  102,
                  105,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "player"
              }
            ]
          }
        },
        {
          "name": "tournament",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  111,
                  117,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "tournament.creator",
                "account": "tournament"
              },
              {
                "kind": "account",
                "path": "tournament.nonce",
                "account": "tournament"
              }
            ]
          }
        },
        {
          "name": "playerUsdc",
          "writable": true
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "tournament"
              }
            ]
          }
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": []
    },
    {
      "name": "leaveClan",
      "docs": [
        "Leaves the clan. Withdraw your deposit first; the captain leaves last."
      ],
      "discriminator": [
        44,
        213,
        211,
        174,
        100,
        163,
        85,
        190
      ],
      "accounts": [
        {
          "name": "wallet",
          "signer": true
        },
        {
          "name": "player",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  108,
                  97,
                  121,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "wallet"
              }
            ]
          }
        },
        {
          "name": "clan",
          "writable": true
        },
        {
          "name": "member",
          "docs": [
            "Membership is proven by this account existing (seeds), not by the player's main squad."
          ],
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  101,
                  109,
                  98,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "clan"
              },
              {
                "kind": "account",
                "path": "wallet"
              }
            ]
          }
        },
        {
          "name": "rentPayer",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "like",
      "docs": [
        "One like per player per post (by profile number)."
      ],
      "discriminator": [
        116,
        148,
        16,
        9,
        250,
        48,
        5,
        114
      ],
      "accounts": [
        {
          "name": "liker",
          "signer": true
        },
        {
          "name": "profile",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  102,
                  105,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "liker"
              }
            ]
          }
        },
        {
          "name": "board",
          "writable": true
        }
      ],
      "args": [
        {
          "name": "seq",
          "type": "u64"
        }
      ]
    },
    {
      "name": "lockPick",
      "docs": [
        "TEE rollup, the player: locks their side and leverage. The first lock makes the Pick private to that player",
        "(a MagicBlock ephemeral permission), so the other player cannot read it until the duel starts."
      ],
      "discriminator": [
        38,
        128,
        138,
        34,
        42,
        49,
        116,
        22
      ],
      "accounts": [
        {
          "name": "player",
          "signer": true
        },
        {
          "name": "duel",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  117,
                  101,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "duel.creator",
                "account": "duel"
              },
              {
                "kind": "account",
                "path": "duel.nonce",
                "account": "duel"
              }
            ]
          }
        },
        {
          "name": "pick",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  105,
                  99,
                  107
                ]
              },
              {
                "kind": "account",
                "path": "duel"
              },
              {
                "kind": "account",
                "path": "player"
              }
            ]
          }
        },
        {
          "name": "permission",
          "writable": true
        },
        {
          "name": "permissionProgram",
          "address": "ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1"
        },
        {
          "name": "ephemeralVault",
          "writable": true,
          "address": "MagicVau1t999999999999999999999999999999999"
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "dir",
          "type": "u8"
        },
        {
          "name": "lev",
          "type": "u16"
        }
      ]
    },
    {
      "name": "lockPickSession",
      "docs": [
        "TEE rollup: lock_pick signed by the player's MagicBlock session key instead of their wallet (no wallet prompt mid",
        "clash). The session token must be the player's, for this program and this signer, and unexpired."
      ],
      "discriminator": [
        131,
        24,
        232,
        72,
        93,
        243,
        245,
        89
      ],
      "accounts": [
        {
          "name": "signer",
          "signer": true
        },
        {
          "name": "player"
        },
        {
          "name": "sessionToken"
        },
        {
          "name": "duel",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  117,
                  101,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "duel.creator",
                "account": "duel"
              },
              {
                "kind": "account",
                "path": "duel.nonce",
                "account": "duel"
              }
            ]
          }
        },
        {
          "name": "pick",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  105,
                  99,
                  107
                ]
              },
              {
                "kind": "account",
                "path": "duel"
              },
              {
                "kind": "account",
                "path": "player"
              }
            ]
          }
        },
        {
          "name": "permission",
          "writable": true
        },
        {
          "name": "permissionProgram",
          "address": "ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1"
        },
        {
          "name": "ephemeralVault",
          "writable": true,
          "address": "MagicVau1t999999999999999999999999999999999"
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "dir",
          "type": "u8"
        },
        {
          "name": "lev",
          "type": "u16"
        }
      ]
    },
    {
      "name": "markWarBell",
      "docs": [
        "Round 5 (R5-3): the crank marks a slice of a war's open positions at the bell (close_position for many at once): each",
        "at a base price published within WAR_BELL_PRICE_SECS after the end, within VOID_GRACE_SECS of it (`war_bell_ok`).",
        "Pass up to WAR_MARK_BATCH pairs [position, its coin's base feed]; a position already marked is skipped, so the crank",
        "sends slices until none is open and a retry is harmless. Round 4's crank put every position in one transaction,",
        "which stopped fitting at about 19 positions, and the side that was behind could then let the war void (PoC-T).",
        "A position whose entry was never priced closes flat."
      ],
      "discriminator": [
        50,
        238,
        73,
        6,
        205,
        110,
        148,
        81
      ],
      "accounts": [
        {
          "name": "crank",
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "war",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  119,
                  97,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "war.clan_a",
                "account": "war"
              },
              {
                "kind": "account",
                "path": "war.clan_b",
                "account": "war"
              },
              {
                "kind": "account",
                "path": "war.nonce",
                "account": "war"
              }
            ]
          }
        },
        {
          "name": "clanA",
          "writable": true
        },
        {
          "name": "clanB",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "markWarEntries",
      "docs": [
        "Round 5 (R5-1): the crank prices the entry of war trades still waiting for one, from each coin's base feed: a price",
        "published at least ENTRY_DELAY_SECS and at most WAR_ENTRY_PRICE_SECS after the trade's execution, before the war's",
        "end (`war_entry_ok`). Pass up to WAR_MARK_BATCH pairs [position, its coin's base feed] after the listed accounts.",
        "A position already priced or closed is skipped, so a retry is harmless. One the crank never prices closes flat at",
        "the bell."
      ],
      "discriminator": [
        115,
        163,
        183,
        241,
        89,
        65,
        251,
        229
      ],
      "accounts": [
        {
          "name": "crank",
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "war",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  119,
                  97,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "war.clan_a",
                "account": "war"
              },
              {
                "kind": "account",
                "path": "war.clan_b",
                "account": "war"
              },
              {
                "kind": "account",
                "path": "war.nonce",
                "account": "war"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "migrateRecord",
      "docs": [
        "Round 5 (R3-9): the admin grows a squad record made before round 5 (a Proposal, Vote or ClanPosition without",
        "`rent_payer`) to the current layout, naming who paid its rent (the relay's sponsor paid for every record on devnet).",
        "The admin pays the extra rent. Records left unmigrated keep working nowhere (the program can't read them) and stay",
        "on chain; docs/AUDIT.md lists how many there were."
      ],
      "discriminator": [
        11,
        152,
        11,
        75,
        10,
        158,
        213,
        126
      ],
      "accounts": [
        {
          "name": "authority",
          "writable": true,
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "record",
          "writable": true
        },
        {
          "name": "rentPayer"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "openBoard",
      "discriminator": [
        78,
        99,
        223,
        200,
        178,
        142,
        47,
        166
      ],
      "accounts": [
        {
          "name": "authority",
          "writable": true,
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "board",
          "writable": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "id",
          "type": "u8"
        }
      ]
    },
    {
      "name": "openChannel",
      "discriminator": [
        91,
        45,
        253,
        71,
        140,
        166,
        107,
        109
      ],
      "accounts": [
        {
          "name": "wallet",
          "signer": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "clan"
        },
        {
          "name": "member",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  101,
                  109,
                  98,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "clan"
              },
              {
                "kind": "account",
                "path": "wallet"
              }
            ]
          }
        },
        {
          "name": "channel",
          "writable": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "id",
          "type": "u8"
        }
      ]
    },
    {
      "name": "openDuel",
      "docs": [
        "Opens a duel and escrows the creator's stake. With a short expiry it is a quick-match",
        "ticket; with a long one it is an open challenge on the board."
      ],
      "discriminator": [
        57,
        46,
        157,
        124,
        71,
        205,
        196,
        29
      ],
      "accounts": [
        {
          "name": "creator",
          "signer": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "player",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  108,
                  97,
                  121,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "creator"
              }
            ]
          }
        },
        {
          "name": "profile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  102,
                  105,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "creator"
              }
            ]
          }
        },
        {
          "name": "duel",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  117,
                  101,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "creator"
              },
              {
                "kind": "arg",
                "path": "nonce"
              }
            ]
          }
        },
        {
          "name": "creatorUsdc",
          "writable": true
        },
        {
          "name": "usdcMint"
        },
        {
          "name": "auth",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  117,
                  116,
                  104
                ]
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "duel"
              }
            ]
          }
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "nonce",
          "type": "u64"
        },
        {
          "name": "stake",
          "type": "u64"
        },
        {
          "name": "poolMask",
          "type": "u8"
        },
        {
          "name": "lenSecs",
          "type": "u32"
        },
        {
          "name": "expiresIn",
          "type": "i64"
        },
        {
          "name": "seedHash",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    },
    {
      "name": "openPrivatePicks",
      "docs": [
        "Solana, sponsor: creates the two Pick accounts of a matched (or rolled) duel that will use private picks."
      ],
      "discriminator": [
        67,
        203,
        152,
        58,
        43,
        45,
        53,
        9
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "duel",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  117,
                  101,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "duel.creator",
                "account": "duel"
              },
              {
                "kind": "account",
                "path": "duel.nonce",
                "account": "duel"
              }
            ]
          }
        },
        {
          "name": "pickA",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  105,
                  99,
                  107
                ]
              },
              {
                "kind": "account",
                "path": "duel"
              },
              {
                "kind": "account",
                "path": "duel.creator",
                "account": "duel"
              }
            ]
          }
        },
        {
          "name": "pickB",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  105,
                  99,
                  107
                ]
              },
              {
                "kind": "account",
                "path": "duel"
              },
              {
                "kind": "account",
                "path": "duel.joiner",
                "account": "duel"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "openStash",
      "discriminator": [
        20,
        235,
        22,
        88,
        145,
        2,
        128,
        169
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "stash",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  116,
                  97,
                  115,
                  104
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              }
            ]
          }
        },
        {
          "name": "usdcMint"
        },
        {
          "name": "auth",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  117,
                  116,
                  104
                ]
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  116,
                  97,
                  115,
                  104,
                  118
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              }
            ]
          }
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "goal",
          "type": "u64"
        },
        {
          "name": "goalName",
          "type": "string"
        }
      ]
    },
    {
      "name": "openTrade",
      "docs": [
        "Solana, the player: opens a game round's position. The stake goes into the trade's vault and the house locks",
        "the maximum win next to it."
      ],
      "discriminator": [
        125,
        254,
        110,
        105,
        226,
        33,
        232,
        107
      ],
      "accounts": [
        {
          "name": "player",
          "signer": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "desk",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  115,
                  107
                ]
              }
            ]
          }
        },
        {
          "name": "profile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  102,
                  105,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "player"
              }
            ]
          }
        },
        {
          "name": "trade",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  116,
                  114,
                  97,
                  100,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "player"
              },
              {
                "kind": "arg",
                "path": "nonce"
              }
            ]
          }
        },
        {
          "name": "playerUsdc",
          "writable": true
        },
        {
          "name": "usdcMint"
        },
        {
          "name": "auth",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  117,
                  116,
                  104
                ]
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  116,
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "trade"
              }
            ]
          }
        },
        {
          "name": "house",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  104,
                  111,
                  117,
                  115,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "nonce",
          "type": "u64"
        },
        {
          "name": "game",
          "type": "u16"
        },
        {
          "name": "kind",
          "type": "u8"
        },
        {
          "name": "market",
          "type": "u8"
        },
        {
          "name": "tradeSide",
          "type": "u8"
        },
        {
          "name": "lev",
          "type": "u16"
        },
        {
          "name": "offsetBps",
          "type": "i32"
        },
        {
          "name": "bandBps",
          "type": "u32"
        },
        {
          "name": "lenSecs",
          "type": "u32"
        },
        {
          "name": "stake",
          "type": "u64"
        }
      ]
    },
    {
      "name": "post",
      "docs": [
        "Posts to the feed (players with a profile). A call points at a stock mint and the app shows the",
        "author's live position in it; a reply points at the post it answers."
      ],
      "discriminator": [
        223,
        96,
        234,
        236,
        158,
        106,
        145,
        94
      ],
      "accounts": [
        {
          "name": "author",
          "signer": true
        },
        {
          "name": "profile",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  102,
                  105,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "author"
              }
            ]
          }
        },
        {
          "name": "board",
          "writable": true
        }
      ],
      "args": [
        {
          "name": "text",
          "type": "string"
        },
        {
          "name": "kind",
          "type": "u8"
        },
        {
          "name": "refkey",
          "type": "pubkey"
        },
        {
          "name": "replyTo",
          "type": "u64"
        }
      ]
    },
    {
      "name": "postMessage",
      "docs": [
        "Posts to a clan channel (members only). Runs inside the rollup."
      ],
      "discriminator": [
        214,
        50,
        100,
        209,
        38,
        34,
        7,
        76
      ],
      "accounts": [
        {
          "name": "author",
          "signer": true
        },
        {
          "name": "channel",
          "writable": true
        },
        {
          "name": "member",
          "docs": [
            "The author's membership in the channel's clan (the handler checks it is the same clan)."
          ],
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  101,
                  109,
                  98,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "member.clan",
                "account": "member"
              },
              {
                "kind": "account",
                "path": "author"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "text",
          "type": "string"
        },
        {
          "name": "kind",
          "type": "u8"
        },
        {
          "name": "refkey",
          "type": "pubkey"
        }
      ]
    },
    {
      "name": "processUndelegation",
      "discriminator": [
        196,
        28,
        41,
        206,
        48,
        37,
        51,
        167
      ],
      "accounts": [
        {
          "name": "baseAccount",
          "writable": true
        },
        {
          "name": "buffer",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  117,
                  110,
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  101,
                  45,
                  98,
                  117,
                  102,
                  102,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "baseAccount"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                181,
                183,
                0,
                225,
                242,
                87,
                58,
                192,
                204,
                6,
                34,
                1,
                52,
                74,
                207,
                151,
                184,
                53,
                6,
                235,
                140,
                229,
                25,
                152,
                204,
                98,
                126,
                24,
                147,
                128,
                167,
                62
              ]
            }
          }
        },
        {
          "name": "payer",
          "writable": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "accountSeeds",
          "type": {
            "vec": "bytes"
          }
        }
      ]
    },
    {
      "name": "propose",
      "docs": [
        "Group trading: a member proposes a trade on the chest.",
        "",
        "Round 4 (R4-1/R4-2): while the squad is in a live war, every trade it opens is a **war trade**: only a member",
        "enlisted on the squad's side may propose one, it is voted by war-ticket weight (not chest shares), and its voting",
        "window ends before the war does. Pass the war ([WAR_SEED…], at `clan.war`) and your ticket",
        "([WAR_TICKET_SEED, war, wallet]) after the listed accounts."
      ],
      "discriminator": [
        93,
        253,
        82,
        168,
        118,
        33,
        102,
        90
      ],
      "accounts": [
        {
          "name": "wallet",
          "signer": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "clan",
          "writable": true
        },
        {
          "name": "member",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  101,
                  109,
                  98,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "clan"
              },
              {
                "kind": "account",
                "path": "wallet"
              }
            ]
          }
        },
        {
          "name": "proposal",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  112,
                  111,
                  115,
                  97,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "clan"
              },
              {
                "kind": "account",
                "path": "clan.proposals",
                "account": "clan"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "coin",
          "type": "u8"
        },
        {
          "name": "dir",
          "type": "u8"
        },
        {
          "name": "lev",
          "type": "u16"
        },
        {
          "name": "sizeBps",
          "type": "u16"
        },
        {
          "name": "voteSecs",
          "type": "i64"
        }
      ]
    },
    {
      "name": "pushBasePrice",
      "docs": [
        "Crank-only, on Solana. Bounded like push_price."
      ],
      "discriminator": [
        123,
        142,
        208,
        166,
        123,
        160,
        96,
        229
      ],
      "accounts": [
        {
          "name": "crank",
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "feed",
          "writable": true
        }
      ],
      "args": [
        {
          "name": "price",
          "type": "u64"
        },
        {
          "name": "sourceTs",
          "type": "i64"
        }
      ]
    },
    {
      "name": "pushPrice",
      "docs": [
        "Crank-only. Works on Solana and inside the ER (where the feed is delegated). `source_ts` is when the crank read",
        "the price from its sources (in chain time); it must move forward and be recent, and the price may move at most",
        "MAX_PUSH_MOVE_BPS_PER_SEC a second (audit H-4). `updated_at` is that source time, so staleness is the source's.",
        "Round 3 (R3-4): the move band is the coin's (see `feed_band`; the FeedBand goes in as the first remaining account)."
      ],
      "discriminator": [
        113,
        238,
        232,
        235,
        60,
        71,
        127,
        203
      ],
      "accounts": [
        {
          "name": "crank",
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "feed",
          "writable": true
        }
      ],
      "args": [
        {
          "name": "price",
          "type": "u64"
        },
        {
          "name": "sourceTs",
          "type": "i64"
        }
      ]
    },
    {
      "name": "rejectProposal",
      "docs": [
        "Anyone can close a proposal that failed once its window is over."
      ],
      "discriminator": [
        114,
        162,
        164,
        82,
        191,
        11,
        102,
        25
      ],
      "accounts": [
        {
          "name": "clan",
          "writable": true
        },
        {
          "name": "proposal",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "requestCoinRoll",
      "docs": [
        "Asks MagicBlock VRF (base-layer queue) to roll the coin for both players."
      ],
      "discriminator": [
        148,
        63,
        220,
        108,
        189,
        232,
        207,
        239
      ],
      "accounts": [
        {
          "name": "player",
          "docs": [
            "One of the duel's two players."
          ],
          "signer": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "duel",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  117,
                  101,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "duel.creator",
                "account": "duel"
              },
              {
                "kind": "account",
                "path": "duel.nonce",
                "account": "duel"
              }
            ]
          }
        },
        {
          "name": "oracleQueue",
          "writable": true
        },
        {
          "name": "programIdentity",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  105,
                  100,
                  101,
                  110,
                  116,
                  105,
                  116,
                  121
                ]
              }
            ]
          }
        },
        {
          "name": "vrfProgram",
          "address": "Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz"
        },
        {
          "name": "slotHashes",
          "address": "SysvarS1otHashes111111111111111111111111111"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "callerSeed",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    },
    {
      "name": "requestTournamentCoin",
      "docs": [
        "Asks MagicBlock VRF to roll the tournament's coin (required on devnet / mainnet)."
      ],
      "discriminator": [
        73,
        255,
        240,
        125,
        234,
        139,
        39,
        192
      ],
      "accounts": [
        {
          "name": "creator",
          "signer": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "tournament",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  111,
                  117,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "tournament.creator",
                "account": "tournament"
              },
              {
                "kind": "account",
                "path": "tournament.nonce",
                "account": "tournament"
              }
            ]
          }
        },
        {
          "name": "oracleQueue",
          "writable": true
        },
        {
          "name": "programIdentity",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  105,
                  100,
                  101,
                  110,
                  116,
                  105,
                  116,
                  121
                ]
              }
            ]
          }
        },
        {
          "name": "vrfProgram",
          "address": "Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz"
        },
        {
          "name": "slotHashes",
          "address": "SysvarS1otHashes111111111111111111111111111"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "callerSeed",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    },
    {
      "name": "resolveRound",
      "docs": [
        "ER, the backup crank only (round 3, R3-2), after the bell: the same rule as the scheduled tick (royale_tick). Wrong",
        "or missing calls lose a life. When one player (or none) is left, or the last round ends, the tournament finishes",
        "and goes back to Solana."
      ],
      "discriminator": [
        165,
        114,
        237,
        158,
        1,
        36,
        70,
        254
      ],
      "accounts": [
        {
          "name": "payer",
          "docs": [
            "Round 3 (R3-2): the crank (the backup scorer) only."
          ],
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "tournament",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  111,
                  117,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "tournament.creator",
                "account": "tournament"
              },
              {
                "kind": "account",
                "path": "tournament.nonce",
                "account": "tournament"
              }
            ]
          }
        },
        {
          "name": "price"
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        },
        {
          "name": "magicContext",
          "writable": true,
          "address": "MagicContext1111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "revealPick",
      "discriminator": [
        31,
        183,
        41,
        226,
        204,
        19,
        57,
        132
      ],
      "accounts": [
        {
          "name": "signer",
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "duel",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  117,
                  101,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "duel.creator",
                "account": "duel"
              },
              {
                "kind": "account",
                "path": "duel.nonce",
                "account": "duel"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "dir",
          "type": "u8"
        },
        {
          "name": "lev",
          "type": "u16"
        },
        {
          "name": "salt",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    },
    {
      "name": "revealSeed",
      "docs": [
        "Local fallback when no VRF oracle runs: both players reveal the seeds they committed at",
        "open/join and the coin comes from sha256(seed_a || seed_b). Refused when VRF is required."
      ],
      "discriminator": [
        196,
        119,
        194,
        112,
        156,
        211,
        239,
        105
      ],
      "accounts": [
        {
          "name": "signer",
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "duel",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  117,
                  101,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "duel.creator",
                "account": "duel"
              },
              {
                "kind": "account",
                "path": "duel.nonce",
                "account": "duel"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "seed",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    },
    {
      "name": "setAvatar",
      "discriminator": [
        35,
        44,
        230,
        191,
        57,
        199,
        184,
        248
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "profile"
          ]
        },
        {
          "name": "profile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  102,
                  105,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "avatar",
          "type": "u8"
        }
      ]
    },
    {
      "name": "setCoin",
      "docs": [
        "Sets coin `index` to read from `feed` (a Clashy PriceFeed or a MagicBlock oracle account). A new coin (or a",
        "new symbol on the same feed) applies now; pointing an existing coin at another feed waits out the timelock, so a",
        "feed can't be swapped under a live game (audit H-3)."
      ],
      "discriminator": [
        168,
        28,
        55,
        167,
        138,
        7,
        17,
        131
      ],
      "accounts": [
        {
          "name": "authority",
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "guard",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  117,
                  97,
                  114,
                  100
                ]
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "index",
          "type": "u8"
        },
        {
          "name": "feed",
          "type": "pubkey"
        },
        {
          "name": "symbol",
          "type": {
            "array": [
              "u8",
              8
            ]
          }
        }
      ]
    },
    {
      "name": "setDesk",
      "docs": [
        "Admin: the edge and the payout cap. The cap only prices new predictions and a lower edge only helps players, so",
        "both apply now; a higher edge (taken from live perps at the bell) waits out the timelock (audit H-3)."
      ],
      "discriminator": [
        208,
        232,
        186,
        57,
        17,
        19,
        5,
        131
      ],
      "accounts": [
        {
          "name": "authority",
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "desk",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  115,
                  107
                ]
              }
            ]
          }
        },
        {
          "name": "guard",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  117,
                  97,
                  114,
                  100
                ]
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "edgeBps",
          "type": "u16"
        },
        {
          "name": "maxMultBps",
          "type": "u32"
        }
      ]
    },
    {
      "name": "setErValidator",
      "docs": [
        "Pins the rollup validator new delegations go to. The first one applies now; changing it waits out the timelock",
        "(a rogue validator could commit any state for the games delegated to it, audit H-3)."
      ],
      "discriminator": [
        205,
        97,
        243,
        133,
        57,
        39,
        134,
        104
      ],
      "accounts": [
        {
          "name": "authority",
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "guard",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  117,
                  97,
                  114,
                  100
                ]
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "validator",
          "type": "pubkey"
        }
      ]
    },
    {
      "name": "setFeedBand",
      "docs": [
        "Admin (round 3, R3-4): a looser crank band for one coin, between the default (DEFAULT_BAND_BPS_PER_SEC, capped at",
        "DEFAULT_BAND_CAP_BPS) and the program's maximum (MAX_PUSH_MOVE_BPS_PER_SEC, MAX_PUSH_MOVE_BPS). Tightening applies",
        "now. Loosening waits out the timelock, except while neither of the coin's crank feeds (the base feed on Solana and",
        "the rollup feed duels, Royales and trades read) has ever been pushed (setup). Round 4 (R4-7): it used to look",
        "at the base feed only, so a coin with a live rollup feed could be loosened at once.",
        "`scripts/set-bands.ts` sets each crypto coin's band from its measured 60-second volatility."
      ],
      "discriminator": [
        71,
        249,
        20,
        2,
        231,
        12,
        195,
        155
      ],
      "accounts": [
        {
          "name": "authority",
          "writable": true,
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "guard",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  117,
                  97,
                  114,
                  100
                ]
              }
            ]
          }
        },
        {
          "name": "band",
          "writable": true
        },
        {
          "name": "baseFeed"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        },
        {
          "name": "feed"
        }
      ],
      "args": [
        {
          "name": "coin",
          "type": "u8"
        },
        {
          "name": "bpsPerSec",
          "type": "u16"
        },
        {
          "name": "capBps",
          "type": "u16"
        }
      ]
    },
    {
      "name": "setGoal",
      "discriminator": [
        36,
        91,
        124,
        161,
        86,
        107,
        200,
        74
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "stash"
          ]
        },
        {
          "name": "stash",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  116,
                  97,
                  115,
                  104
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "goal",
          "type": "u64"
        },
        {
          "name": "goalName",
          "type": "string"
        }
      ]
    },
    {
      "name": "setLimits",
      "docs": [
        "The player's own controls. A lower daily limit applies at once; a higher one waits a day."
      ],
      "discriminator": [
        207,
        50,
        250,
        67,
        211,
        33,
        70,
        91
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "profile"
          ]
        },
        {
          "name": "profile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  102,
                  105,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "dailyLimit",
          "type": "u64"
        },
        {
          "name": "saveBps",
          "type": "u16"
        },
        {
          "name": "roundupStep",
          "type": "u64"
        }
      ]
    },
    {
      "name": "setMarket",
      "docs": [
        "Admin: sets market `index` (an existing one, or the next new one): its price account and its 60-second",
        "volatility in bps, which prices predictions (0 turns predictions off for it; perps stay on; otherwise at least",
        "MIN_VOL_BPS). A new market or a new volatility applies now (a trade's odds are fixed when it opens); pointing an",
        "existing market at another price account waits out the timelock, so no live trade's feed can be swapped."
      ],
      "discriminator": [
        24,
        133,
        119,
        187,
        28,
        115,
        163,
        81
      ],
      "accounts": [
        {
          "name": "authority",
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "desk",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  115,
                  107
                ]
              }
            ]
          }
        },
        {
          "name": "guard",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  117,
                  97,
                  114,
                  100
                ]
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "index",
          "type": "u8"
        },
        {
          "name": "feed",
          "type": "pubkey"
        },
        {
          "name": "volBps",
          "type": "u32"
        }
      ]
    },
    {
      "name": "setSquadRules",
      "docs": [
        "Admin: the squad rules (audit N-1, round 2): how long a new captain waits before they can declare or accept a war,",
        "and how long a declared war waits before it can be accepted. The first call sets them (setup); after that raising",
        "applies now and lowering waits out the timelock."
      ],
      "discriminator": [
        57,
        0,
        26,
        72,
        189,
        236,
        18,
        19
      ],
      "accounts": [
        {
          "name": "authority",
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "guard",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  117,
                  97,
                  114,
                  100
                ]
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "captainTenureSecs",
          "type": "i64"
        },
        {
          "name": "warNoticeSecs",
          "type": "i64"
        }
      ]
    },
    {
      "name": "setTimelock",
      "docs": [
        "Admin: a longer timelock takes effect now; a shorter one waits out the current timelock."
      ],
      "discriminator": [
        131,
        159,
        222,
        21,
        225,
        226,
        54,
        214
      ],
      "accounts": [
        {
          "name": "authority",
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "guard",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  117,
                  97,
                  114,
                  100
                ]
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "delay",
          "type": "i64"
        }
      ]
    },
    {
      "name": "setVrfQueue",
      "docs": [
        "Points coin rolls at another MagicBlock VRF queue (it must be owned by the VRF program)."
      ],
      "discriminator": [
        202,
        97,
        92,
        18,
        245,
        254,
        206,
        102
      ],
      "accounts": [
        {
          "name": "authority",
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "queue"
        }
      ],
      "args": []
    },
    {
      "name": "settleDuel",
      "docs": [
        "Solana: pays the pot (minus rake) to the winner, or refunds both on a tie; updates ratings."
      ],
      "discriminator": [
        148,
        90,
        251,
        130,
        217,
        144,
        190,
        239
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "duel",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  117,
                  101,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "duel.creator",
                "account": "duel"
              },
              {
                "kind": "account",
                "path": "duel.nonce",
                "account": "duel"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "duel"
              }
            ]
          }
        },
        {
          "name": "auth",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  117,
                  116,
                  104
                ]
              }
            ]
          }
        },
        {
          "name": "creatorUsdc",
          "writable": true
        },
        {
          "name": "joinerUsdc",
          "writable": true
        },
        {
          "name": "creatorPlayer",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  108,
                  97,
                  121,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "duel.creator",
                "account": "duel"
              }
            ]
          }
        },
        {
          "name": "joinerPlayer",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  108,
                  97,
                  121,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "duel.joiner",
                "account": "duel"
              }
            ]
          }
        },
        {
          "name": "treasury",
          "writable": true
        },
        {
          "name": "rentPayer",
          "writable": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": []
    },
    {
      "name": "settleTournament",
      "discriminator": [
        106,
        1,
        252,
        206,
        251,
        192,
        194,
        84
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "tournament",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  111,
                  117,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "tournament.creator",
                "account": "tournament"
              },
              {
                "kind": "account",
                "path": "tournament.nonce",
                "account": "tournament"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "tournament"
              }
            ]
          }
        },
        {
          "name": "auth",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  117,
                  116,
                  104
                ]
              }
            ]
          }
        },
        {
          "name": "treasury",
          "writable": true
        },
        {
          "name": "rentPayer",
          "writable": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": []
    },
    {
      "name": "settleTrade",
      "docs": [
        "Solana, anyone (normally the Magic Action): pays a finished trade. The player gets the payout, the fee goes to",
        "the treasury and the rest of the vault (the unused cover, or the lost stake) goes to the house."
      ],
      "discriminator": [
        252,
        176,
        98,
        248,
        73,
        123,
        8,
        157
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "desk",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  115,
                  107
                ]
              }
            ]
          }
        },
        {
          "name": "trade",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  116,
                  114,
                  97,
                  100,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "trade.player",
                "account": "gameTrade"
              },
              {
                "kind": "account",
                "path": "trade.nonce",
                "account": "gameTrade"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  116,
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "trade"
              }
            ]
          }
        },
        {
          "name": "auth",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  117,
                  116,
                  104
                ]
              }
            ]
          }
        },
        {
          "name": "playerUsdc",
          "writable": true
        },
        {
          "name": "house",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  104,
                  111,
                  117,
                  115,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "treasury",
          "writable": true
        },
        {
          "name": "rentPayer",
          "writable": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": []
    },
    {
      "name": "settleWar",
      "docs": [
        "After the window: the clan with the better return (score change over starting chest) takes",
        "the pot minus rake into its chest; a tie refunds both."
      ],
      "discriminator": [
        165,
        205,
        21,
        245,
        164,
        115,
        160,
        40
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "clanA",
          "writable": true
        },
        {
          "name": "clanB",
          "writable": true
        },
        {
          "name": "chestA",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  104,
                  101,
                  115,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "clanA"
              }
            ]
          }
        },
        {
          "name": "chestB",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  104,
                  101,
                  115,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "clanB"
              }
            ]
          }
        },
        {
          "name": "war",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  119,
                  97,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "war.clan_a",
                "account": "war"
              },
              {
                "kind": "account",
                "path": "war.clan_b",
                "account": "war"
              },
              {
                "kind": "account",
                "path": "war.nonce",
                "account": "war"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "war"
              }
            ]
          }
        },
        {
          "name": "auth",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  117,
                  116,
                  104
                ]
              }
            ]
          }
        },
        {
          "name": "treasury",
          "writable": true
        },
        {
          "name": "rentPayer",
          "writable": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "pool",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  119,
                  112,
                  111,
                  111,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "war"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "startDuel",
      "docs": [
        "ER, anyone: starts a duel with no MagicBlock crank (the backup crank's check_duel runs it). Round 3 (R3-6): it no",
        "longer reads a price; the entry is the first price the crank's check reads that was published at least",
        "ENTRY_DELAY_SECS after this request (none within ENTRY_WINDOW_SECS: the duel is a refunded draw)."
      ],
      "discriminator": [
        188,
        143,
        206,
        111,
        77,
        207,
        62,
        244
      ],
      "accounts": [
        {
          "name": "signer",
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "duel",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  117,
                  101,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "duel.creator",
                "account": "duel"
              },
              {
                "kind": "account",
                "path": "duel.nonce",
                "account": "duel"
              }
            ]
          }
        },
        {
          "name": "price"
        },
        {
          "name": "guard",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  117,
                  97,
                  114,
                  100
                ]
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "startDuelCranked",
      "docs": [
        "Rollup: start_duel, plus a MagicBlock crank that runs tick_duel every second until the bell and the void grace",
        "have passed. Either player (or the sponsor) can send it."
      ],
      "discriminator": [
        211,
        208,
        4,
        16,
        202,
        113,
        197,
        252
      ],
      "accounts": [
        {
          "name": "signer",
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "game",
          "writable": true
        },
        {
          "name": "price"
        },
        {
          "name": "magicFeeVault",
          "writable": true
        },
        {
          "name": "keeper",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  107,
                  101,
                  101,
                  112,
                  101,
                  114
                ]
              }
            ]
          }
        },
        {
          "name": "guard",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  117,
                  97,
                  114,
                  100
                ]
              }
            ]
          }
        },
        {
          "name": "magicContext",
          "writable": true,
          "address": "MagicContext1111111111111111111111111111111"
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        },
        {
          "name": "instructions",
          "address": "Sysvar1nstructions1111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "startPrivateDuel",
      "docs": [
        "TEE rollup, either player (or the sponsor): once both picks are locked, copies them into the duel, makes both",
        "picks public, sets the entry price, starts the clock, schedules the MagicBlock crank that runs tick_duel every",
        "second, and sends the two Picks home (the keeper signs)."
      ],
      "discriminator": [
        129,
        157,
        56,
        157,
        35,
        158,
        72,
        74
      ],
      "accounts": [
        {
          "name": "signer",
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "duel",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  117,
                  101,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "duel.creator",
                "account": "duel"
              },
              {
                "kind": "account",
                "path": "duel.nonce",
                "account": "duel"
              }
            ]
          }
        },
        {
          "name": "pickA",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  105,
                  99,
                  107
                ]
              },
              {
                "kind": "account",
                "path": "duel"
              },
              {
                "kind": "account",
                "path": "duel.creator",
                "account": "duel"
              }
            ]
          }
        },
        {
          "name": "pickB",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  105,
                  99,
                  107
                ]
              },
              {
                "kind": "account",
                "path": "duel"
              },
              {
                "kind": "account",
                "path": "duel.joiner",
                "account": "duel"
              }
            ]
          }
        },
        {
          "name": "guard",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  117,
                  97,
                  114,
                  100
                ]
              }
            ]
          }
        },
        {
          "name": "permissionA",
          "writable": true
        },
        {
          "name": "permissionB",
          "writable": true
        },
        {
          "name": "price"
        },
        {
          "name": "magicFeeVault",
          "writable": true
        },
        {
          "name": "keeper",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  107,
                  101,
                  101,
                  112,
                  101,
                  114
                ]
              }
            ]
          }
        },
        {
          "name": "permissionProgram",
          "address": "ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1"
        },
        {
          "name": "ephemeralVault",
          "writable": true,
          "address": "MagicVau1t999999999999999999999999999999999"
        },
        {
          "name": "magicContext",
          "writable": true,
          "address": "MagicContext1111111111111111111111111111111"
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        },
        {
          "name": "instructions",
          "address": "Sysvar1nstructions1111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "startTournament",
      "docs": [
        "ER, creator (or anyone after the lobby time): starts a Royale with no MagicBlock crank. Round 3 (R3-6): round 1's",
        "opening price is the first one the crank's resolve_round reads that was published after this request."
      ],
      "discriminator": [
        164,
        168,
        208,
        157,
        43,
        10,
        220,
        241
      ],
      "accounts": [
        {
          "name": "signer",
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "tournament",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  111,
                  117,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "tournament.creator",
                "account": "tournament"
              },
              {
                "kind": "account",
                "path": "tournament.nonce",
                "account": "tournament"
              }
            ]
          }
        },
        {
          "name": "price"
        },
        {
          "name": "guard",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  117,
                  97,
                  114,
                  100
                ]
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "startTournamentCranked",
      "docs": [
        "Rollup: start_tournament, plus a MagicBlock crank that runs tick_round every second until the last round could end."
      ],
      "discriminator": [
        15,
        78,
        113,
        79,
        2,
        250,
        14,
        199
      ],
      "accounts": [
        {
          "name": "signer",
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "game",
          "writable": true
        },
        {
          "name": "price"
        },
        {
          "name": "magicFeeVault",
          "writable": true
        },
        {
          "name": "keeper",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  107,
                  101,
                  101,
                  112,
                  101,
                  114
                ]
              }
            ]
          }
        },
        {
          "name": "guard",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  117,
                  97,
                  114,
                  100
                ]
              }
            ]
          }
        },
        {
          "name": "magicContext",
          "writable": true,
          "address": "MagicContext1111111111111111111111111111111"
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        },
        {
          "name": "instructions",
          "address": "Sysvar1nstructions1111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "startTrade",
      "docs": [
        "Rollup, anyone: starts the trade and schedules a MagicBlock crank that runs tick_trade every second (audit C-1):",
        "ticks enforce knockouts on time and score the trade at the bell, so nobody chooses the exit moment. Round 3 (R3-6):",
        "the start no longer reads a price. The entry is the first price a scheduled tick reads that was published at least",
        "ENTRY_DELAY_SECS after this request (a prediction's strikes are fixed then, relative to it), so starting at a",
        "moment of your choosing buys nothing; with no such price within ENTRY_WINDOW_SECS the trade is voided in full."
      ],
      "discriminator": [
        70,
        121,
        62,
        113,
        254,
        13,
        7,
        66
      ],
      "accounts": [
        {
          "name": "signer",
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "desk",
          "docs": [
            "Names the trade's price account; the desk stays on Solana and is cloned read-only into the rollup."
          ],
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  115,
                  107
                ]
              }
            ]
          }
        },
        {
          "name": "trade",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  116,
                  114,
                  97,
                  100,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "trade.player",
                "account": "gameTrade"
              },
              {
                "kind": "account",
                "path": "trade.nonce",
                "account": "gameTrade"
              }
            ]
          }
        },
        {
          "name": "price"
        },
        {
          "name": "guard",
          "docs": [
            "Pending admin changes (a trade can't start if one would reach it before it ends)."
          ],
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  117,
                  97,
                  114,
                  100
                ]
              }
            ]
          }
        },
        {
          "name": "keeper",
          "docs": [
            "The keeper schedules and pays the trade's crank (it is delegated to the rollup)."
          ],
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  107,
                  101,
                  101,
                  112,
                  101,
                  114
                ]
              }
            ]
          }
        },
        {
          "name": "magicFeeVault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  97,
                  103,
                  105,
                  99,
                  45,
                  102,
                  101,
                  101,
                  45,
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "config.er_validator",
                "account": "config"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                181,
                183,
                0,
                225,
                242,
                87,
                58,
                192,
                204,
                6,
                34,
                1,
                52,
                74,
                207,
                151,
                184,
                53,
                6,
                235,
                140,
                229,
                25,
                152,
                204,
                98,
                126,
                24,
                147,
                128,
                167,
                62
              ]
            }
          }
        },
        {
          "name": "magicContext",
          "writable": true,
          "address": "MagicContext1111111111111111111111111111111"
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        },
        {
          "name": "instructions",
          "address": "Sysvar1nstructions1111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "stashInvest",
      "docs": [
        "Buys a tokenized stock with USDC from the Stash, through Orca Whirlpool. The shares land in the",
        "player's own token account; the cost is recorded on chain in their Holding."
      ],
      "discriminator": [
        67,
        203,
        224,
        243,
        45,
        106,
        83,
        135
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "profile",
            "stash"
          ]
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "profile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  102,
                  105,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              }
            ]
          }
        },
        {
          "name": "stash",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  116,
                  97,
                  115,
                  104
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  116,
                  97,
                  115,
                  104,
                  118
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              }
            ]
          }
        },
        {
          "name": "auth",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  117,
                  116,
                  104
                ]
              }
            ]
          }
        },
        {
          "name": "holding",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  104,
                  111,
                  108,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              },
              {
                "kind": "account",
                "path": "sw.stock_mint",
                "account": "stockSwap"
              }
            ]
          }
        },
        {
          "name": "treasury",
          "docs": [
            "The treasury's USDC account: receives the protocol fee on every Stash trade."
          ],
          "writable": true
        },
        {
          "name": "sw",
          "accounts": [
            {
              "name": "whirlpool",
              "writable": true
            },
            {
              "name": "stockMint"
            },
            {
              "name": "usdcMint"
            },
            {
              "name": "ownerStock",
              "writable": true
            },
            {
              "name": "vaultA",
              "writable": true
            },
            {
              "name": "vaultB",
              "writable": true
            },
            {
              "name": "tickArray0",
              "writable": true
            },
            {
              "name": "tickArray1",
              "writable": true
            },
            {
              "name": "tickArray2",
              "writable": true
            },
            {
              "name": "oracle",
              "writable": true
            },
            {
              "name": "tokenProgram",
              "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
            },
            {
              "name": "token2022Program",
              "address": "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"
            },
            {
              "name": "memoProgram",
              "address": "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr"
            },
            {
              "name": "whirlpoolProgram",
              "address": "whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc"
            }
          ]
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "usdcIn",
          "type": "u64"
        },
        {
          "name": "minShares",
          "type": "u64"
        }
      ]
    },
    {
      "name": "stashSave",
      "docs": [
        "Moves USDC from the player's wallet into their Stash. `kind` records where it came from:",
        "put in by hand, a round-up on a payment made in the same transaction, or a slice of a win."
      ],
      "discriminator": [
        4,
        14,
        254,
        57,
        124,
        194,
        1,
        81
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "profile",
            "stash"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "profile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  102,
                  105,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              }
            ]
          }
        },
        {
          "name": "stash",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  116,
                  97,
                  115,
                  104
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  116,
                  97,
                  115,
                  104,
                  118
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              }
            ]
          }
        },
        {
          "name": "auth",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  117,
                  116,
                  104
                ]
              }
            ]
          }
        },
        {
          "name": "ownerUsdc",
          "writable": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": [
        {
          "name": "amount",
          "type": "u64"
        },
        {
          "name": "kind",
          "type": "u8"
        }
      ]
    },
    {
      "name": "stashSell",
      "docs": [
        "Sells shares bought through the Stash back to USDC (into the Stash), through Orca Whirlpool."
      ],
      "discriminator": [
        196,
        252,
        18,
        163,
        192,
        9,
        225,
        141
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "profile",
            "stash"
          ]
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "profile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  102,
                  105,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              }
            ]
          }
        },
        {
          "name": "stash",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  116,
                  97,
                  115,
                  104
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  116,
                  97,
                  115,
                  104,
                  118
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              }
            ]
          }
        },
        {
          "name": "auth",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  117,
                  116,
                  104
                ]
              }
            ]
          }
        },
        {
          "name": "holding",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  104,
                  111,
                  108,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              },
              {
                "kind": "account",
                "path": "sw.stock_mint",
                "account": "stockSwap"
              }
            ]
          }
        },
        {
          "name": "treasury",
          "docs": [
            "The treasury's USDC account: receives the protocol fee on every Stash trade."
          ],
          "writable": true
        },
        {
          "name": "sw",
          "accounts": [
            {
              "name": "whirlpool",
              "writable": true
            },
            {
              "name": "stockMint"
            },
            {
              "name": "usdcMint"
            },
            {
              "name": "ownerStock",
              "writable": true
            },
            {
              "name": "vaultA",
              "writable": true
            },
            {
              "name": "vaultB",
              "writable": true
            },
            {
              "name": "tickArray0",
              "writable": true
            },
            {
              "name": "tickArray1",
              "writable": true
            },
            {
              "name": "tickArray2",
              "writable": true
            },
            {
              "name": "oracle",
              "writable": true
            },
            {
              "name": "tokenProgram",
              "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
            },
            {
              "name": "token2022Program",
              "address": "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"
            },
            {
              "name": "memoProgram",
              "address": "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr"
            },
            {
              "name": "whirlpoolProgram",
              "address": "whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc"
            }
          ]
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "shares",
          "type": "u64"
        },
        {
          "name": "minUsdc",
          "type": "u64"
        }
      ]
    },
    {
      "name": "stashWithdraw",
      "docs": [
        "The owner can always take their savings out."
      ],
      "discriminator": [
        147,
        125,
        6,
        52,
        121,
        74,
        170,
        195
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "profile",
            "stash"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "profile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  102,
                  105,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              }
            ]
          }
        },
        {
          "name": "stash",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  116,
                  97,
                  115,
                  104
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  116,
                  97,
                  115,
                  104,
                  118
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              }
            ]
          }
        },
        {
          "name": "auth",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  117,
                  116,
                  104
                ]
              }
            ]
          }
        },
        {
          "name": "ownerUsdc",
          "writable": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": [
        {
          "name": "amount",
          "type": "u64"
        }
      ]
    },
    {
      "name": "takeBreak",
      "docs": [
        "A break from staking that the player sets on themselves. It can be extended, never shortened."
      ],
      "discriminator": [
        48,
        120,
        169,
        107,
        195,
        195,
        154,
        35
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "profile"
          ]
        },
        {
          "name": "profile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  102,
                  105,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "secs",
          "type": "i64"
        }
      ]
    },
    {
      "name": "tickDuel",
      "docs": [
        "Rollup, run every second by the MagicBlock crank the start scheduled, and only by it (round 3, R3-2: the same",
        "instructions-sysvar check as tick_trade; a player's own tick is refused). The first ticks set the entry (R3-6); then",
        "each tick scores the duel at its price: a knockout ends it before the bell, and at the bell only a price published",
        "right after the bell finishes it. With no such price in the bell window, or no entry price in the entry window,",
        "it ends as a draw and is refunded. A finished duel goes home signed by the keeper, with the settle Magic Action."
      ],
      "discriminator": [
        185,
        85,
        156,
        137,
        1,
        28,
        51,
        108
      ],
      "accounts": [
        {
          "name": "keeper",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  107,
                  101,
                  101,
                  112,
                  101,
                  114
                ]
              }
            ]
          }
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "duel",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  117,
                  101,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "duel.creator",
                "account": "duel"
              },
              {
                "kind": "account",
                "path": "duel.nonce",
                "account": "duel"
              }
            ]
          }
        },
        {
          "name": "price"
        },
        {
          "name": "magicFeeVault",
          "writable": true
        },
        {
          "name": "instructions",
          "address": "Sysvar1nstructions1111111111111111111111111"
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        },
        {
          "name": "magicContext",
          "writable": true,
          "address": "MagicContext1111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "tickRound",
      "docs": [
        "Rollup, run every second by the MagicBlock crank the start scheduled, and only by it (round 3, R3-2): sets the",
        "opening price, then resolves each round at a price published right after its bell (see royale_tick). When the",
        "Royale ends it goes home signed by the keeper, with the settle Magic Action."
      ],
      "discriminator": [
        64,
        128,
        41,
        16,
        98,
        222,
        193,
        74
      ],
      "accounts": [
        {
          "name": "keeper",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  107,
                  101,
                  101,
                  112,
                  101,
                  114
                ]
              }
            ]
          }
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "tournament",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  111,
                  117,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "tournament.creator",
                "account": "tournament"
              },
              {
                "kind": "account",
                "path": "tournament.nonce",
                "account": "tournament"
              }
            ]
          }
        },
        {
          "name": "price"
        },
        {
          "name": "magicFeeVault",
          "writable": true
        },
        {
          "name": "instructions",
          "address": "Sysvar1nstructions1111111111111111111111111"
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        },
        {
          "name": "magicContext",
          "writable": true,
          "address": "MagicContext1111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "tickTrade",
      "docs": [
        "Rollup, run every second by the MagicBlock crank start_trade scheduled, and only by it (round 2, N-3): the rollup",
        "instructions sysvar must show this instruction running as the keeper's scheduled task for this trade (see",
        "scheduled_by_keeper); a player's own tick_trade at a moment they chose is refused. It acts only as trade_tick_outcome says: a knockout, the bell (at a price published",
        "at or after the bell), or a void when no tick could price the bell within BELL_WINDOW_SECS. A finished trade goes",
        "home signed by the keeper with the settle Magic Action."
      ],
      "discriminator": [
        191,
        151,
        132,
        65,
        29,
        222,
        45,
        227
      ],
      "accounts": [
        {
          "name": "keeper",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  107,
                  101,
                  101,
                  112,
                  101,
                  114
                ]
              }
            ]
          }
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "desk",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  115,
                  107
                ]
              }
            ]
          }
        },
        {
          "name": "trade",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  116,
                  114,
                  97,
                  100,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "trade.player",
                "account": "gameTrade"
              },
              {
                "kind": "account",
                "path": "trade.nonce",
                "account": "gameTrade"
              }
            ]
          }
        },
        {
          "name": "price"
        },
        {
          "name": "magicFeeVault",
          "writable": true
        },
        {
          "name": "instructions",
          "address": "Sysvar1nstructions1111111111111111111111111"
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        },
        {
          "name": "magicContext",
          "writable": true,
          "address": "MagicContext1111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "tournamentCoinCallback",
      "discriminator": [
        234,
        45,
        192,
        58,
        153,
        53,
        129,
        199
      ],
      "accounts": [
        {
          "name": "vrfProgramIdentity",
          "docs": [
            "MagicBlock VRF's scoped identity for this program: only the VRF program can sign as it."
          ],
          "signer": true,
          "address": "EAAMAmEn2AtnTg1tbuEHCMDNXGiJX49YULfZxHyV9iMh"
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "tournament",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  111,
                  117,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "tournament.creator",
                "account": "tournament"
              },
              {
                "kind": "account",
                "path": "tournament.nonce",
                "account": "tournament"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "randomness",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    },
    {
      "name": "transferAdmin",
      "docs": [
        "Admin, step 1 of 2: names the next admin (for example a Squads multisig vault). Default clears it."
      ],
      "discriminator": [
        42,
        242,
        66,
        106,
        228,
        10,
        111,
        156
      ],
      "accounts": [
        {
          "name": "authority",
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "guard",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  117,
                  97,
                  114,
                  100
                ]
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "newAdmin",
          "type": "pubkey"
        }
      ]
    },
    {
      "name": "transferCaptain",
      "docs": [
        "The captain hands the role to another member (audit M-3: a captain could never leave or hand over). The new",
        "captain's tenure starts now (round 2, N-1): no war for them until it has run. Round 4 (R4-1): never during a war.",
        "Round 5 (R5-4): nor while the squad's own declaration is pending (clan.war is set from declare_war on)."
      ],
      "discriminator": [
        129,
        224,
        189,
        141,
        126,
        125,
        225,
        34
      ],
      "accounts": [
        {
          "name": "signer",
          "signer": true
        },
        {
          "name": "clan",
          "writable": true
        },
        {
          "name": "newCaptain",
          "docs": [
            "The new captain's membership in this squad."
          ],
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  101,
                  109,
                  98,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "clan"
              },
              {
                "kind": "account",
                "path": "new_captain.wallet",
                "account": "member"
              }
            ]
          }
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "term",
          "docs": [
            "The squad's captaincy record (round 2, N-1): who is captain and since when."
          ],
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  113,
                  117,
                  97,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "clan"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "updateConfig",
      "docs": [
        "Round 2 (N-2/N-5): a new crank key waits out the timelock like any other change that can touch a live game (the",
        "crank moves prices within the per-second band, and a key the admin swapped in would carry on from the feed's last",
        "price and source time, never from scratch). Pausing the crank (crank = the default key, which nobody can sign for)",
        "applies at once: a leaked crank key is stopped immediately, the feeds go stale and live games are refunded.",
        "Lowering the rake and turning VRF on apply now; raising the rake (RAKE_TIMELOCK_SECS), a new treasury and turning",
        "VRF off wait out the timelock."
      ],
      "discriminator": [
        29,
        158,
        252,
        191,
        10,
        83,
        219,
        99
      ],
      "accounts": [
        {
          "name": "authority",
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "guard",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  117,
                  97,
                  114,
                  100
                ]
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "rakeBps",
          "type": "u16"
        },
        {
          "name": "vrfRequired",
          "type": "bool"
        },
        {
          "name": "crank",
          "type": "pubkey"
        },
        {
          "name": "treasury",
          "type": "pubkey"
        }
      ]
    },
    {
      "name": "voidDuel",
      "docs": [
        "Rollup, anyone: a live duel nobody could finish (the crank stalled, or nobody checked) is voided once its bell is",
        "VOID_GRACE_SECS past. It ends as a draw and goes back to Solana, where settle_duel refunds both stakes with no rake,",
        "so money can never be stuck on the rollup (audit M-H2)."
      ],
      "discriminator": [
        65,
        60,
        119,
        158,
        245,
        56,
        35,
        216
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "duel",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  117,
                  101,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "duel.creator",
                "account": "duel"
              },
              {
                "kind": "account",
                "path": "duel.nonce",
                "account": "duel"
              }
            ]
          }
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        },
        {
          "name": "magicContext",
          "writable": true,
          "address": "MagicContext1111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "voidTournament",
      "docs": [
        "Solana: players left with the most lives split the pot minus rake. Remaining accounts are",
        "every player's USDC token account in join order.",
        "Rollup, anyone: a Royale whose round nobody could resolve (the crank stalled) ends VOID_GRACE_SECS after that round's",
        "bell, with the players still on the most lives sharing the pot at settle, and goes back to Solana (audit M-H2)."
      ],
      "discriminator": [
        70,
        20,
        227,
        159,
        19,
        173,
        216,
        152
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "tournament",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  111,
                  117,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "tournament.creator",
                "account": "tournament"
              },
              {
                "kind": "account",
                "path": "tournament.nonce",
                "account": "tournament"
              }
            ]
          }
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        },
        {
          "name": "magicContext",
          "writable": true,
          "address": "MagicContext1111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "voidTrade",
      "docs": [
        "Rollup, anyone: a trade nobody finished (VOID_GRACE_SECS past its bell), or one that never started",
        "(TRADE_SETUP_SECS after it opened), is voided: the stake comes back in full and the house gets its cover back."
      ],
      "discriminator": [
        16,
        208,
        194,
        86,
        161,
        46,
        10,
        193
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "trade",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  116,
                  114,
                  97,
                  100,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "trade.player",
                "account": "gameTrade"
              },
              {
                "kind": "account",
                "path": "trade.nonce",
                "account": "gameTrade"
              }
            ]
          }
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        },
        {
          "name": "magicContext",
          "writable": true,
          "address": "MagicContext1111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "voidWar",
      "docs": [
        "Round 4 (R4-5, replacing R3-4's stale-feed void): anyone may void a live war that still has an open position once",
        "its marking window is over (VOID_GRACE_SECS after the end: the crank never marked it at the bell). Never during the",
        "war, so the side that is behind can't wait for a crank stall and void a war it is losing; a void favours nobody:",
        "every ticket gets exactly its own amount back (claim_war), no rake, and both squads are free again. The position",
        "stays open for its captain to close once prices return; it no longer counts for any war."
      ],
      "discriminator": [
        238,
        249,
        14,
        94,
        208,
        174,
        226,
        39
      ],
      "accounts": [
        {
          "name": "clanA",
          "writable": true
        },
        {
          "name": "clanB",
          "writable": true
        },
        {
          "name": "war",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  119,
                  97,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "war.clan_a",
                "account": "war"
              },
              {
                "kind": "account",
                "path": "war.clan_b",
                "account": "war"
              },
              {
                "kind": "account",
                "path": "war.nonce",
                "account": "war"
              }
            ]
          }
        },
        {
          "name": "pool",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  119,
                  112,
                  111,
                  111,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "war"
              }
            ]
          }
        },
        {
          "name": "position",
          "docs": [
            "An open position of either squad."
          ]
        },
        {
          "name": "baseFeed",
          "docs": [
            "The position's coin's base feed. Round 4: no longer read (a void depends only on the clock); kept so the",
            "instruction's accounts stay as clients know them."
          ]
        }
      ],
      "args": []
    },
    {
      "name": "vote",
      "docs": [
        "Votes are weighted by the member's chest shares; one vote per member per proposal. Voting locks the voter's own",
        "shares until the proposal's deadline (no vote can be cast after it), so one deposit can't vote twice.",
        "",
        "Round 4 (R4-1/R4-2): a war trade (WAR_OPEN) is voted by members enlisted on the squad's side, weighted by their",
        "war ticket (tickets can't move during a live war, so nothing is locked). Pass the war and your ticket after the",
        "listed accounts, as for `propose`."
      ],
      "discriminator": [
        227,
        110,
        155,
        23,
        136,
        126,
        172,
        25
      ],
      "accounts": [
        {
          "name": "wallet",
          "signer": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "clan",
          "relations": [
            "proposal"
          ]
        },
        {
          "name": "member",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  101,
                  109,
                  98,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "clan"
              },
              {
                "kind": "account",
                "path": "wallet"
              }
            ]
          }
        },
        {
          "name": "proposal",
          "writable": true
        },
        {
          "name": "vote",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  111,
                  116,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "proposal"
              },
              {
                "kind": "account",
                "path": "wallet"
              }
            ]
          }
        },
        {
          "name": "voteLock",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  108,
                  111,
                  99,
                  107
                ]
              },
              {
                "kind": "account",
                "path": "clan"
              },
              {
                "kind": "account",
                "path": "wallet"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "yes",
          "type": "bool"
        }
      ]
    },
    {
      "name": "withdrawChest",
      "docs": [
        "Redeems `shares` of your chest shares for their pro-rata part of the chest. Blocked only for a member whose own",
        "vote is still open (audit H-1: an open proposal no longer freezes anyone else's withdrawals). Round 3 (R3-1): a war",
        "never locks the chest; only members' enlisted tickets are at stake."
      ],
      "discriminator": [
        213,
        44,
        156,
        136,
        142,
        235,
        4,
        185
      ],
      "accounts": [
        {
          "name": "wallet",
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "clan",
          "writable": true
        },
        {
          "name": "member",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  101,
                  109,
                  98,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "clan"
              },
              {
                "kind": "account",
                "path": "wallet"
              }
            ]
          }
        },
        {
          "name": "chest",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  104,
                  101,
                  115,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "clan"
              }
            ]
          }
        },
        {
          "name": "auth",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  117,
                  116,
                  104
                ]
              }
            ]
          }
        },
        {
          "name": "walletUsdc",
          "writable": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "voteLock",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  108,
                  111,
                  99,
                  107
                ]
              },
              {
                "kind": "account",
                "path": "clan"
              },
              {
                "kind": "account",
                "path": "wallet"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "shares",
          "type": "u64"
        }
      ]
    },
    {
      "name": "withdrawHouse",
      "docs": [
        "Solana, admin: takes free USDC out of the house vault (to any USDC account). Safe while trades are open: each",
        "open trade's stake and the house's cover for it sit in that trade's own vault, never in the house vault."
      ],
      "discriminator": [
        226,
        236,
        222,
        156,
        198,
        230,
        70,
        147
      ],
      "accounts": [
        {
          "name": "authority",
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "desk",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  115,
                  107
                ]
              }
            ]
          }
        },
        {
          "name": "house",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  104,
                  111,
                  117,
                  115,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "auth",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  117,
                  116,
                  104
                ]
              }
            ]
          }
        },
        {
          "name": "to",
          "writable": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": [
        {
          "name": "amount",
          "type": "u64"
        }
      ]
    }
  ],
  "accounts": [
    {
      "name": "board",
      "discriminator": [
        79,
        48,
        160,
        63,
        153,
        132,
        240,
        56
      ]
    },
    {
      "name": "channel",
      "discriminator": [
        49,
        159,
        99,
        106,
        220,
        87,
        219,
        88
      ]
    },
    {
      "name": "clan",
      "discriminator": [
        179,
        33,
        233,
        29,
        6,
        237,
        105,
        241
      ]
    },
    {
      "name": "clanPosition",
      "discriminator": [
        219,
        119,
        0,
        254,
        4,
        113,
        209,
        53
      ]
    },
    {
      "name": "config",
      "discriminator": [
        155,
        12,
        170,
        224,
        30,
        250,
        204,
        130
      ]
    },
    {
      "name": "desk",
      "discriminator": [
        33,
        28,
        147,
        6,
        226,
        158,
        166,
        73
      ]
    },
    {
      "name": "duel",
      "discriminator": [
        126,
        229,
        210,
        60,
        177,
        135,
        124,
        224
      ]
    },
    {
      "name": "feedBand",
      "discriminator": [
        132,
        110,
        179,
        63,
        201,
        129,
        162,
        149
      ]
    },
    {
      "name": "gameTrade",
      "discriminator": [
        246,
        123,
        12,
        118,
        16,
        221,
        165,
        194
      ]
    },
    {
      "name": "guard",
      "discriminator": [
        54,
        187,
        84,
        137,
        192,
        15,
        74,
        248
      ]
    },
    {
      "name": "handle",
      "discriminator": [
        150,
        96,
        143,
        54,
        64,
        147,
        63,
        63
      ]
    },
    {
      "name": "holding",
      "discriminator": [
        23,
        96,
        64,
        250,
        235,
        191,
        0,
        144
      ]
    },
    {
      "name": "keeper",
      "discriminator": [
        127,
        221,
        194,
        46,
        120,
        73,
        144,
        77
      ]
    },
    {
      "name": "member",
      "discriminator": [
        54,
        19,
        162,
        21,
        29,
        166,
        17,
        198
      ]
    },
    {
      "name": "pick",
      "discriminator": [
        240,
        89,
        147,
        71,
        106,
        143,
        252,
        174
      ]
    },
    {
      "name": "player",
      "discriminator": [
        205,
        222,
        112,
        7,
        165,
        155,
        206,
        218
      ]
    },
    {
      "name": "priceFeed",
      "discriminator": [
        189,
        103,
        252,
        23,
        152,
        35,
        243,
        156
      ]
    },
    {
      "name": "profile",
      "discriminator": [
        184,
        101,
        165,
        188,
        95,
        63,
        127,
        188
      ]
    },
    {
      "name": "proposal",
      "discriminator": [
        26,
        94,
        189,
        187,
        116,
        136,
        53,
        33
      ]
    },
    {
      "name": "registry",
      "discriminator": [
        47,
        174,
        110,
        246,
        184,
        182,
        252,
        218
      ]
    },
    {
      "name": "sessionTokenV2",
      "discriminator": [
        178,
        3,
        85,
        254,
        13,
        116,
        128,
        41
      ]
    },
    {
      "name": "squadTerm",
      "discriminator": [
        160,
        230,
        78,
        220,
        41,
        15,
        193,
        15
      ]
    },
    {
      "name": "stash",
      "discriminator": [
        154,
        19,
        11,
        205,
        56,
        69,
        175,
        234
      ]
    },
    {
      "name": "tournament",
      "discriminator": [
        175,
        139,
        119,
        242,
        115,
        194,
        57,
        92
      ]
    },
    {
      "name": "vote",
      "discriminator": [
        96,
        91,
        104,
        57,
        145,
        35,
        172,
        155
      ]
    },
    {
      "name": "voteLock",
      "discriminator": [
        83,
        95,
        46,
        43,
        238,
        13,
        207,
        97
      ]
    },
    {
      "name": "war",
      "discriminator": [
        54,
        31,
        229,
        114,
        29,
        29,
        212,
        65
      ]
    },
    {
      "name": "warPool",
      "discriminator": [
        26,
        60,
        80,
        239,
        116,
        108,
        108,
        136
      ]
    },
    {
      "name": "warTicket",
      "discriminator": [
        70,
        66,
        37,
        151,
        109,
        209,
        10,
        109
      ]
    }
  ],
  "events": [
    {
      "name": "adminChanged",
      "discriminator": [
        232,
        34,
        31,
        226,
        62,
        18,
        19,
        114
      ]
    },
    {
      "name": "changeApplied",
      "discriminator": [
        226,
        1,
        224,
        100,
        192,
        110,
        58,
        24
      ]
    },
    {
      "name": "changeCancelled",
      "discriminator": [
        139,
        179,
        97,
        81,
        214,
        21,
        119,
        93
      ]
    },
    {
      "name": "changeQueued",
      "discriminator": [
        232,
        143,
        80,
        230,
        125,
        117,
        169,
        213
      ]
    },
    {
      "name": "changeSkipped",
      "discriminator": [
        229,
        4,
        214,
        136,
        177,
        231,
        150,
        130
      ]
    },
    {
      "name": "duelFinished",
      "discriminator": [
        127,
        102,
        161,
        129,
        33,
        105,
        117,
        116
      ]
    },
    {
      "name": "duelSettled",
      "discriminator": [
        254,
        160,
        50,
        193,
        155,
        112,
        122,
        64
      ]
    },
    {
      "name": "roundResolved",
      "discriminator": [
        204,
        146,
        253,
        187,
        8,
        61,
        75,
        29
      ]
    },
    {
      "name": "roundVoided",
      "discriminator": [
        236,
        16,
        226,
        252,
        168,
        201,
        103,
        69
      ]
    },
    {
      "name": "tradeFee",
      "discriminator": [
        61,
        42,
        219,
        191,
        171,
        251,
        41,
        208
      ]
    },
    {
      "name": "tradeFinished",
      "discriminator": [
        241,
        125,
        48,
        121,
        227,
        136,
        240,
        11
      ]
    },
    {
      "name": "tradeSettled",
      "discriminator": [
        22,
        119,
        166,
        225,
        175,
        53,
        93,
        216
      ]
    },
    {
      "name": "warClaimed",
      "discriminator": [
        38,
        115,
        255,
        237,
        198,
        190,
        173,
        166
      ]
    },
    {
      "name": "warEnlisted",
      "discriminator": [
        88,
        28,
        151,
        221,
        189,
        79,
        19,
        246
      ]
    },
    {
      "name": "warMarked",
      "discriminator": [
        161,
        102,
        92,
        37,
        228,
        245,
        120,
        144
      ]
    },
    {
      "name": "warSettled",
      "discriminator": [
        104,
        73,
        156,
        105,
        135,
        13,
        71,
        206
      ]
    },
    {
      "name": "warTradeOpened",
      "discriminator": [
        97,
        189,
        245,
        196,
        5,
        218,
        182,
        190
      ]
    },
    {
      "name": "warVoided",
      "discriminator": [
        65,
        111,
        60,
        111,
        18,
        199,
        252,
        93
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "unauthorized",
      "msg": "Only the config authority can do this"
    },
    {
      "code": 6001,
      "name": "rakeTooHigh",
      "msg": "Rake is above the 10% cap"
    },
    {
      "code": 6002,
      "name": "badCoin",
      "msg": "Coin index is out of range or not configured"
    },
    {
      "code": 6003,
      "name": "feedMismatch",
      "msg": "Price account does not match the configured feed"
    },
    {
      "code": 6004,
      "name": "feedInvalid",
      "msg": "Price account has the wrong owner or layout"
    },
    {
      "code": 6005,
      "name": "priceStale",
      "msg": "Price is stale"
    },
    {
      "code": 6006,
      "name": "priceZero",
      "msg": "Price must be positive"
    },
    {
      "code": 6007,
      "name": "stakeTooLow",
      "msg": "Stake is below the minimum"
    },
    {
      "code": 6008,
      "name": "badLength",
      "msg": "Duel length is out of range"
    },
    {
      "code": 6009,
      "name": "badLeverage",
      "msg": "Leverage is out of range"
    },
    {
      "code": 6010,
      "name": "badSide",
      "msg": "Side must be 1 (long) or 2 (short)"
    },
    {
      "code": 6011,
      "name": "wrongStatus",
      "msg": "This step is not allowed in the current status"
    },
    {
      "code": 6012,
      "name": "expired",
      "msg": "The challenge has expired"
    },
    {
      "code": 6013,
      "name": "notExpired",
      "msg": "The challenge has not expired yet"
    },
    {
      "code": 6014,
      "name": "selfJoin",
      "msg": "You cannot join your own duel"
    },
    {
      "code": 6015,
      "name": "notPlayer",
      "msg": "Not a player in this game"
    },
    {
      "code": 6016,
      "name": "alreadyDone",
      "msg": "Already done"
    },
    {
      "code": 6017,
      "name": "revealMismatch",
      "msg": "Reveal does not match the committed hash"
    },
    {
      "code": 6018,
      "name": "commitsPending",
      "msg": "Both players must commit before revealing"
    },
    {
      "code": 6019,
      "name": "vrfRequired",
      "msg": "This deployment requires MagicBlock VRF for randomness"
    },
    {
      "code": 6020,
      "name": "invalidQueue",
      "msg": "VRF queue does not match"
    },
    {
      "code": 6021,
      "name": "vrfInflight",
      "msg": "A VRF request is already in flight"
    },
    {
      "code": 6022,
      "name": "emptyPool",
      "msg": "Coin pool is empty"
    },
    {
      "code": 6023,
      "name": "stillRunning",
      "msg": "The game is still running"
    },
    {
      "code": 6024,
      "name": "payoutMismatch",
      "msg": "Payout account does not match"
    },
    {
      "code": 6025,
      "name": "badName",
      "msg": "Clan name is empty or too long"
    },
    {
      "code": 6026,
      "name": "alreadyInClan",
      "msg": "Already in a clan"
    },
    {
      "code": 6027,
      "name": "notInClan",
      "msg": "Not in this clan"
    },
    {
      "code": 6028,
      "name": "notCaptain",
      "msg": "Only the clan captain can do this"
    },
    {
      "code": 6029,
      "name": "chestTooLow",
      "msg": "Not enough in the clan chest"
    },
    {
      "code": 6030,
      "name": "warLocked",
      "msg": "The chest is locked by an active war"
    },
    {
      "code": 6031,
      "name": "badVoteWindow",
      "msg": "Vote window is out of range"
    },
    {
      "code": 6032,
      "name": "votingClosed",
      "msg": "Voting is closed"
    },
    {
      "code": 6033,
      "name": "votingOpen",
      "msg": "Voting is still open and has no majority yet"
    },
    {
      "code": 6034,
      "name": "notPassed",
      "msg": "The proposal did not pass"
    },
    {
      "code": 6035,
      "name": "noWeight",
      "msg": "You need a chest deposit to vote"
    },
    {
      "code": 6036,
      "name": "badSize",
      "msg": "Size must be between 1 and 100 percent"
    },
    {
      "code": 6037,
      "name": "selfWar",
      "msg": "A clan cannot war itself"
    },
    {
      "code": 6038,
      "name": "badWarLength",
      "msg": "War length is out of range"
    },
    {
      "code": 6039,
      "name": "warNotOver",
      "msg": "The war has not ended"
    },
    {
      "code": 6040,
      "name": "tourFull",
      "msg": "Tournament is full"
    },
    {
      "code": 6041,
      "name": "alreadyJoined",
      "msg": "Already joined"
    },
    {
      "code": 6042,
      "name": "tooFewPlayers",
      "msg": "Need at least two players"
    },
    {
      "code": 6043,
      "name": "roundRunning",
      "msg": "Round is still running"
    },
    {
      "code": 6044,
      "name": "roundOver",
      "msg": "Round is over; wait for it to resolve"
    },
    {
      "code": 6045,
      "name": "eliminated",
      "msg": "You are out of this tournament"
    },
    {
      "code": 6046,
      "name": "overflow",
      "msg": "Math overflow"
    },
    {
      "code": 6047,
      "name": "warStakeTooBig",
      "msg": "A war can stake at most half the chest"
    },
    {
      "code": 6048,
      "name": "notEnoughShares",
      "msg": "Not enough chest shares"
    },
    {
      "code": 6049,
      "name": "noValidator",
      "msg": "The rollup validator is not configured"
    },
    {
      "code": 6050,
      "name": "positionsOpen",
      "msg": "Close every clan position first"
    },
    {
      "code": 6051,
      "name": "voteOpen",
      "msg": "Withdrawals wait until the clan's open votes close"
    },
    {
      "code": 6052,
      "name": "badHandle",
      "msg": "Names are 3 to 16 characters: lowercase letters, digits and underscore"
    },
    {
      "code": 6053,
      "name": "badGoalName",
      "msg": "Goal name is too long"
    },
    {
      "code": 6054,
      "name": "badAvatar",
      "msg": "Pick one of the 20 avatars"
    },
    {
      "code": 6055,
      "name": "onBreak",
      "msg": "You are on a break you set yourself; staking opens again when it ends"
    },
    {
      "code": 6056,
      "name": "dailyLimit",
      "msg": "This would go over the daily limit you set"
    },
    {
      "code": 6057,
      "name": "badBreak",
      "msg": "A break can be up to 30 days and cannot be shortened"
    },
    {
      "code": 6058,
      "name": "badSaveShare",
      "msg": "Save at most 100 percent"
    },
    {
      "code": 6059,
      "name": "stashLow",
      "msg": "Not enough USDC in your Stash"
    },
    {
      "code": 6060,
      "name": "badMessage",
      "msg": "Messages are 1 to 120 bytes"
    },
    {
      "code": 6061,
      "name": "notMember",
      "msg": "Only clan members can post here"
    },
    {
      "code": 6062,
      "name": "badChannel",
      "msg": "Unknown channel"
    },
    {
      "code": 6063,
      "name": "zeroAmount",
      "msg": "Amount must be above zero"
    },
    {
      "code": 6064,
      "name": "badPool",
      "msg": "That pool is not this stock against USDC on Orca Whirlpool"
    },
    {
      "code": 6065,
      "name": "slippage",
      "msg": "The swap returned less than your minimum"
    },
    {
      "code": 6066,
      "name": "notEnoughStock",
      "msg": "Not enough shares"
    },
    {
      "code": 6067,
      "name": "badPost",
      "msg": "Posts are 1 to 140 bytes"
    },
    {
      "code": 6068,
      "name": "alreadyLiked",
      "msg": "Already liked"
    },
    {
      "code": 6069,
      "name": "postGone",
      "msg": "That post is no longer on the board"
    },
    {
      "code": 6070,
      "name": "crankIsAdmin",
      "msg": "The crank key must not be the admin key"
    },
    {
      "code": 6071,
      "name": "stepClosed",
      "msg": "Too late: the time for this step has passed"
    },
    {
      "code": 6072,
      "name": "noShares",
      "msg": "Only members with shares in the chest can propose a trade"
    },
    {
      "code": 6073,
      "name": "needsMajority",
      "msg": "Only a captain who holds most of the chest can stake it in a war"
    },
    {
      "code": 6074,
      "name": "badSession",
      "msg": "The session key is not valid for this player"
    },
    {
      "code": 6075,
      "name": "badTrade",
      "msg": "Unknown trade kind, side or leverage"
    },
    {
      "code": 6076,
      "name": "badOdds",
      "msg": "No fair odds for that call: its win chance must be between 5% and 95%"
    },
    {
      "code": 6077,
      "name": "houseShort",
      "msg": "The house vault can't cover this trade's maximum win right now"
    },
    {
      "code": 6078,
      "name": "noVol",
      "msg": "Predictions aren't open on that coin"
    },
    {
      "code": 6079,
      "name": "notUpgradeAuthority",
      "msg": "Only the program's upgrade authority can initialize it"
    },
    {
      "code": 6080,
      "name": "timelocked",
      "msg": "That admin change is still in its timelock"
    },
    {
      "code": 6081,
      "name": "queueFull",
      "msg": "The timelock queue is full; apply or cancel a pending change first"
    },
    {
      "code": 6082,
      "name": "noChange",
      "msg": "No pending change in that slot"
    },
    {
      "code": 6083,
      "name": "changePending",
      "msg": "An admin change to this game's price feed or rake takes effect before the game could end; start it after the change"
    },
    {
      "code": 6084,
      "name": "delayTooShort",
      "msg": "The timelock must be at least two days"
    },
    {
      "code": 6085,
      "name": "badTreasury",
      "msg": "The treasury must be a USDC token account"
    },
    {
      "code": 6086,
      "name": "staleSource",
      "msg": "The price source time must move forward and be recent"
    },
    {
      "code": 6087,
      "name": "priceJump",
      "msg": "The price moved more than the crank may move it in one update"
    },
    {
      "code": 6088,
      "name": "priceUncertain",
      "msg": "The oracle price is not fully verified or its confidence band is too wide"
    },
    {
      "code": 6089,
      "name": "sharesLocked",
      "msg": "Your shares are locked by a vote that is still open; release the vote once its proposal closes"
    },
    {
      "code": 6090,
      "name": "stakeTooSmall",
      "msg": "Proposing needs at least 1% of the chest's shares (or the captain)"
    },
    {
      "code": 6091,
      "name": "notProposer",
      "msg": "Only the proposer or the captain can cancel a proposal"
    },
    {
      "code": 6092,
      "name": "proposalOpen",
      "msg": "That proposal is still open"
    },
    {
      "code": 6093,
      "name": "voteReleased",
      "msg": "That vote is already released"
    },
    {
      "code": 6094,
      "name": "notSquadMember",
      "msg": "Only that member can claim the captaincy for themselves"
    },
    {
      "code": 6095,
      "name": "noMajority",
      "msg": "Only a member holding over half of the chest's shares can claim the captaincy"
    },
    {
      "code": 6096,
      "name": "notPendingAdmin",
      "msg": "Only the pending admin can accept the admin role"
    },
    {
      "code": 6097,
      "name": "volTooLow",
      "msg": "A volatility of 0 (off) or at least the floor is required"
    },
    {
      "code": 6098,
      "name": "exposureCap",
      "msg": "This trade's maximum win is too large a share of the house vault"
    },
    {
      "code": 6099,
      "name": "noProfile",
      "msg": "A creator needs a Clashy profile to open a Royale"
    },
    {
      "code": 6100,
      "name": "captainTenure",
      "msg": "A new captain can't declare or accept a war until their tenure has run"
    },
    {
      "code": 6101,
      "name": "warNotice",
      "msg": "A declared war can only be accepted after its notice period, so members can leave first"
    },
    {
      "code": 6102,
      "name": "captainChanged",
      "msg": "The declaring squad changed captain after the war was declared"
    },
    {
      "code": 6103,
      "name": "sameControl",
      "msg": "One wallet can't control both sides of a war"
    },
    {
      "code": 6104,
      "name": "notScheduler",
      "msg": "Only the crank's scheduled tick (signed by the rollup validator) can score a trade"
    },
    {
      "code": 6105,
      "name": "enlistClosed",
      "msg": "Enlisting (or taking a ticket back) is open only while the war is declared"
    },
    {
      "code": 6106,
      "name": "wrongSide",
      "msg": "You're enlisted on the other side of this war"
    },
    {
      "code": 6107,
      "name": "enlistOverStake",
      "msg": "That would put more on this side than the war's stake"
    },
    {
      "code": 6108,
      "name": "notEnoughEnlisted",
      "msg": "Both sides need at least 1 USDC enlisted before the war can start"
    },
    {
      "code": 6109,
      "name": "claimNotReady",
      "msg": "This ticket can't be claimed yet"
    },
    {
      "code": 6110,
      "name": "priceFresh",
      "msg": "That position's price is still fresh: close it and settle the war instead"
    },
    {
      "code": 6111,
      "name": "badBand",
      "msg": "A feed band must be between the default band and the program's maximum"
    },
    {
      "code": 6112,
      "name": "notCrank",
      "msg": "Only the crank (the backup scorer) can do this"
    },
    {
      "code": 6113,
      "name": "captaincyFrozen",
      "msg": "The captaincy can't change while the squad is in a war"
    },
    {
      "code": 6114,
      "name": "noTicket",
      "msg": "War trades are proposed, voted and executed only by members enlisted on this squad's side of the war"
    },
    {
      "code": 6115,
      "name": "noQuorum",
      "msg": "A war trade needs yes votes from over half of the tickets enlisted on this squad's side"
    },
    {
      "code": 6116,
      "name": "warTradeOnly",
      "msg": "While the squad is at war only its war trades (voted by tickets) can open positions"
    },
    {
      "code": 6117,
      "name": "warBell",
      "msg": "A war position is closed only at the war's end, by the crank, at a price published right after it"
    },
    {
      "code": 6118,
      "name": "warLastCall",
      "msg": "War trades stop before the war's last minute (a quarter of a short war), so every entry is priced before the bell"
    },
    {
      "code": 6119,
      "name": "warPositionCap",
      "msg": "A squad may hold at most 10 war positions"
    },
    {
      "code": 6120,
      "name": "warExposureCap",
      "msg": "That would take the side's war positions past one full-size trade at the top leverage"
    },
    {
      "code": 6121,
      "name": "warOppositeSide",
      "msg": "A side can't hold a long and a short on the same coin in one war"
    },
    {
      "code": 6122,
      "name": "warPositionsList",
      "msg": "Pass every open war position of the squad (and nothing else) after the ticket and the pool"
    },
    {
      "code": 6123,
      "name": "needTwoVoters",
      "msg": "With two or more members enlisted on a side, a war trade needs yes votes from at least two of them"
    },
    {
      "code": 6124,
      "name": "noEntryPending",
      "msg": "This war position has no entry price to wait for, or its entry window has passed"
    },
    {
      "code": 6125,
      "name": "notMigratable",
      "msg": "Only an old-layout record can be migrated"
    }
  ],
  "types": [
    {
      "name": "adminChanged",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "old",
            "type": "pubkey"
          },
          {
            "name": "new",
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "board",
      "docs": [
        "The public calls feed: the last BOARD_POSTS posts in a ring, live on the MagicBlock rollup."
      ],
      "serialization": "bytemuck",
      "repr": {
        "kind": "c"
      },
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "count",
            "type": "u64"
          },
          {
            "name": "id",
            "type": "u8"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "pad",
            "type": {
              "array": [
                "u8",
                6
              ]
            }
          },
          {
            "name": "posts",
            "type": {
              "array": [
                {
                  "defined": {
                    "name": "post"
                  }
                },
                24
              ]
            }
          }
        ]
      }
    },
    {
      "name": "change",
      "docs": [
        "A queued admin change. It can be applied by anyone once `eta` has passed, or cancelled by the admin before that."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "kind",
            "type": "u8"
          },
          {
            "name": "index",
            "type": "u8"
          },
          {
            "name": "key",
            "type": "pubkey"
          },
          {
            "name": "value",
            "type": "u64"
          },
          {
            "name": "symbol",
            "type": {
              "array": [
                "u8",
                8
              ]
            }
          },
          {
            "name": "queuedAt",
            "type": "i64"
          },
          {
            "name": "eta",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "changeApplied",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "slot",
            "type": "u8"
          },
          {
            "name": "kind",
            "type": "u8"
          },
          {
            "name": "index",
            "type": "u8"
          },
          {
            "name": "key",
            "type": "pubkey"
          },
          {
            "name": "value",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "changeCancelled",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "slot",
            "type": "u8"
          },
          {
            "name": "kind",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "changeQueued",
      "docs": [
        "Audit H-3: every admin change that could touch a game is announced, then waits out the timelock."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "slot",
            "type": "u8"
          },
          {
            "name": "kind",
            "type": "u8"
          },
          {
            "name": "index",
            "type": "u8"
          },
          {
            "name": "key",
            "type": "pubkey"
          },
          {
            "name": "value",
            "type": "u64"
          },
          {
            "name": "eta",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "changeSkipped",
      "docs": [
        "Round 3 (R3-7): a due change apply_due couldn't apply; it was dropped unapplied (the admin may queue it again)."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "slot",
            "type": "u8"
          },
          {
            "name": "kind",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "channel",
      "docs": [
        "One clan channel: the last CHAT_MSGS messages in a ring. Delegated to the MagicBlock rollup, so",
        "posting is instant and costs the player nothing; members of the clan only."
      ],
      "serialization": "bytemuck",
      "repr": {
        "kind": "c"
      },
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "clan",
            "type": "pubkey"
          },
          {
            "name": "count",
            "docs": [
              "Messages ever posted; the newest sits at (count - 1) % CHAT_MSGS."
            ],
            "type": "u64"
          },
          {
            "name": "id",
            "type": "u8"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "pad",
            "type": {
              "array": [
                "u8",
                6
              ]
            }
          },
          {
            "name": "msgs",
            "type": {
              "array": [
                {
                  "defined": {
                    "name": "chatMsg"
                  }
                },
                24
              ]
            }
          }
        ]
      }
    },
    {
      "name": "chatMsg",
      "serialization": "bytemuck",
      "repr": {
        "kind": "c"
      },
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "author",
            "type": "pubkey"
          },
          {
            "name": "refkey",
            "type": "pubkey"
          },
          {
            "name": "ts",
            "type": "i64"
          },
          {
            "name": "kind",
            "type": "u8"
          },
          {
            "name": "len",
            "type": "u8"
          },
          {
            "name": "text",
            "type": {
              "array": [
                "u8",
                120
              ]
            }
          },
          {
            "name": "pad",
            "type": {
              "array": [
                "u8",
                6
              ]
            }
          }
        ]
      }
    },
    {
      "name": "clan",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "name",
            "type": {
              "array": [
                "u8",
                24
              ]
            }
          },
          {
            "name": "captain",
            "type": "pubkey"
          },
          {
            "name": "crest",
            "type": "u8"
          },
          {
            "name": "members",
            "type": "u32"
          },
          {
            "name": "chest",
            "docs": [
              "USDC base units in the chest vault: members' deposits, minus war stakes lost, plus war pots won."
            ],
            "type": "u64"
          },
          {
            "name": "shares",
            "docs": [
              "Total chest shares held by members. A share is worth `chest / shares` USDC base units."
            ],
            "type": "u64"
          },
          {
            "name": "scorePnl",
            "docs": [
              "Realized paper P&L of the clan's voted trades, in USDC base units of notional."
            ],
            "type": "i64"
          },
          {
            "name": "proposals",
            "type": "u64"
          },
          {
            "name": "positionsOpen",
            "type": "u16"
          },
          {
            "name": "openVotes",
            "docs": [
              "Proposals still open. Withdrawals wait until they close, so one deposit cannot vote twice."
            ],
            "type": "u16"
          },
          {
            "name": "wins",
            "type": "u32"
          },
          {
            "name": "losses",
            "type": "u32"
          },
          {
            "name": "war",
            "type": "pubkey"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "chestBump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "clanPosition",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "clan",
            "type": "pubkey"
          },
          {
            "name": "proposal",
            "type": "u64"
          },
          {
            "name": "coin",
            "type": "u8"
          },
          {
            "name": "side",
            "type": "u8"
          },
          {
            "name": "lev",
            "type": "u16"
          },
          {
            "name": "notional",
            "type": "u64"
          },
          {
            "name": "entryPrice",
            "type": "u64"
          },
          {
            "name": "exitPrice",
            "type": "u64"
          },
          {
            "name": "openedAt",
            "type": "i64"
          },
          {
            "name": "closedAt",
            "type": "i64"
          },
          {
            "name": "pnl",
            "type": "i64"
          },
          {
            "name": "open",
            "type": "bool"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "rentPayer",
            "docs": [
              "Round 5 (R3-9): paid the position's rent; gets it back when it is closed (close_clan_position)."
            ],
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "coin",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "feed",
            "docs": [
              "Price account for this coin: a Clashy `PriceFeed` (crank-pushed) or a MagicBlock oracle account."
            ],
            "type": "pubkey"
          },
          {
            "name": "symbol",
            "type": {
              "array": [
                "u8",
                8
              ]
            }
          }
        ]
      }
    },
    {
      "name": "config",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "authority",
            "type": "pubkey"
          },
          {
            "name": "treasury",
            "type": "pubkey"
          },
          {
            "name": "crank",
            "docs": [
              "Pushes prices into Clashy feeds (a keeper reading a public price API)."
            ],
            "type": "pubkey"
          },
          {
            "name": "rakeBps",
            "type": "u16"
          },
          {
            "name": "vrfRequired",
            "docs": [
              "When true (devnet / mainnet), coins are rolled only by MagicBlock VRF.",
              "When false (local stack without a VRF oracle), a two-party commit-reveal roll is allowed."
            ],
            "type": "bool"
          },
          {
            "name": "coinCount",
            "type": "u8"
          },
          {
            "name": "coins",
            "type": {
              "array": [
                {
                  "defined": {
                    "name": "coin"
                  }
                },
                8
              ]
            }
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "vrfQueue",
            "docs": [
              "The MagicBlock VRF oracle queue coin rolls go to: the base queue on devnet and mainnet, or",
              "MagicBlock's test queue on a local stack running their `vrf-oracle`."
            ],
            "type": "pubkey"
          },
          {
            "name": "erValidator",
            "docs": [
              "The MagicBlock rollup validator duels and tournaments may be delegated to (set by the admin)."
            ],
            "type": "pubkey"
          },
          {
            "name": "usdcMint",
            "docs": [
              "The stake currency: every stake, chest, war pot and entry is this SPL mint (USDC)."
            ],
            "type": "pubkey"
          },
          {
            "name": "authBump",
            "docs": [
              "Bump of the `auth` PDA that owns every vault token account."
            ],
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "desk",
      "docs": [
        "House settings for game trades (seeds [DESK_SEED]). The house vault is the token account at [HOUSE_SEED]."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "houseBump",
            "type": "u8"
          },
          {
            "name": "edgeBps",
            "docs": [
              "The house edge: taken from a perp's profit, and priced into a prediction's multiplier."
            ],
            "type": "u16"
          },
          {
            "name": "maxMultBps",
            "docs": [
              "The most a prediction may pay, in bps of its stake (e.g. 100_000 = 10x)."
            ],
            "type": "u32"
          },
          {
            "name": "marketCount",
            "type": "u8"
          },
          {
            "name": "markets",
            "docs": [
              "The price account of each market (a MagicBlock oracle feed or a Clashy feed); a trade names its market by index."
            ],
            "type": {
              "array": [
                "pubkey",
                48
              ]
            }
          },
          {
            "name": "volBps",
            "docs": [
              "Per market: the standard deviation of its 60-second return, in bps. 0 means no predictions on that market."
            ],
            "type": {
              "array": [
                "u32",
                48
              ]
            }
          },
          {
            "name": "coverLocked",
            "docs": [
              "USDC the house has locked in open trades (their maximum win)."
            ],
            "type": "u64"
          },
          {
            "name": "openTrades",
            "type": "u32"
          },
          {
            "name": "trades",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "duel",
      "docs": [
        "A 1v1 knockout duel. Stakes sit in the `vault` PDA on Solana; the duel itself is",
        "delegated to the ER while it is live."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "creator",
            "type": "pubkey"
          },
          {
            "name": "joiner",
            "type": "pubkey"
          },
          {
            "name": "nonce",
            "type": "u64"
          },
          {
            "name": "stake",
            "type": "u64"
          },
          {
            "name": "status",
            "type": "u8"
          },
          {
            "name": "poolMask",
            "docs": [
              "Bitmask over config coins the roll may pick."
            ],
            "type": "u8"
          },
          {
            "name": "coin",
            "type": "u8"
          },
          {
            "name": "lenSecs",
            "type": "u32"
          },
          {
            "name": "expiresAt",
            "type": "i64"
          },
          {
            "name": "vrfPending",
            "type": "bool"
          },
          {
            "name": "randomness",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "seedHash",
            "docs": [
              "Commit-reveal seeds for the local roll (unused when VRF rolls)."
            ],
            "type": {
              "array": [
                {
                  "array": [
                    "u8",
                    32
                  ]
                },
                2
              ]
            }
          },
          {
            "name": "seed",
            "type": {
              "array": [
                {
                  "array": [
                    "u8",
                    32
                  ]
                },
                2
              ]
            }
          },
          {
            "name": "seedsRevealed",
            "type": "u8"
          },
          {
            "name": "pickHash",
            "docs": [
              "Sealed picks: sha256(side || leverage_le || salt)."
            ],
            "type": {
              "array": [
                {
                  "array": [
                    "u8",
                    32
                  ]
                },
                2
              ]
            }
          },
          {
            "name": "picksCommitted",
            "type": "u8"
          },
          {
            "name": "side",
            "type": {
              "array": [
                "u8",
                2
              ]
            }
          },
          {
            "name": "lev",
            "type": {
              "array": [
                "u16",
                2
              ]
            }
          },
          {
            "name": "picksRevealed",
            "type": "u8"
          },
          {
            "name": "entryPrice",
            "type": "u64"
          },
          {
            "name": "exitPrice",
            "type": "u64"
          },
          {
            "name": "startTs",
            "type": "i64"
          },
          {
            "name": "endTs",
            "type": "i64"
          },
          {
            "name": "pnlBps",
            "docs": [
              "Leveraged P&L in basis points of stake, per player."
            ],
            "type": {
              "array": [
                "i64",
                2
              ]
            }
          },
          {
            "name": "ko",
            "type": "u8"
          },
          {
            "name": "winner",
            "docs": [
              "0 none, 1 creator, 2 joiner, 3 tie."
            ],
            "type": "u8"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "vaultBump",
            "type": "u8"
          },
          {
            "name": "matchedAt",
            "docs": [
              "When the joiner matched; after DUEL_SETUP_SECS a duel stuck before the rollup can be aborted."
            ],
            "type": "i64"
          },
          {
            "name": "rentPayer",
            "docs": [
              "Paid the rent for the duel and its vault (the sponsor); gets the vault's rent back when it closes."
            ],
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "duelFinished",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "duel",
            "type": "pubkey"
          },
          {
            "name": "coin",
            "type": "u8"
          },
          {
            "name": "entryPrice",
            "type": "u64"
          },
          {
            "name": "exitPrice",
            "type": "u64"
          },
          {
            "name": "pnlBps",
            "type": {
              "array": [
                "i64",
                2
              ]
            }
          },
          {
            "name": "ko",
            "type": "u8"
          },
          {
            "name": "winner",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "duelSettled",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "duel",
            "type": "pubkey"
          },
          {
            "name": "winner",
            "type": "u8"
          },
          {
            "name": "paid",
            "type": "u64"
          },
          {
            "name": "rake",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "feedBand",
      "docs": [
        "A looser move band for one coin's crank feeds (seeds [BAND_SEED, coin], audit R3-4). Without one, the crank may move",
        "a feed at most DEFAULT_BAND_BPS_PER_SEC a second (capped at DEFAULT_BAND_CAP_BPS); a band can only loosen that, up to",
        "the program's maximum, and loosening an existing feed waits out the timelock."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "coin",
            "type": "u8"
          },
          {
            "name": "bpsPerSec",
            "type": "u16"
          },
          {
            "name": "capBps",
            "type": "u16"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "gameTrade",
      "docs": [
        "One game round's real position (seeds [GTRADE_SEED, player, nonce]); its vault holds the stake plus the house cover."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "player",
            "type": "pubkey"
          },
          {
            "name": "nonce",
            "type": "u64"
          },
          {
            "name": "game",
            "docs": [
              "Which game opened it (an index in the app's catalog), for the receipt and stats."
            ],
            "type": "u16"
          },
          {
            "name": "kind",
            "type": "u8"
          },
          {
            "name": "market",
            "docs": [
              "Index into the desk's markets."
            ],
            "type": "u8"
          },
          {
            "name": "side",
            "type": "u8"
          },
          {
            "name": "lev",
            "type": "u16"
          },
          {
            "name": "offsetBps",
            "type": "i32"
          },
          {
            "name": "bandBps",
            "type": "u32"
          },
          {
            "name": "stake",
            "type": "u64"
          },
          {
            "name": "cover",
            "docs": [
              "What the house locked into the vault: the trade's maximum win."
            ],
            "type": "u64"
          },
          {
            "name": "multBps",
            "docs": [
              "Prediction payout on a win, in bps of the stake (0 for perps)."
            ],
            "type": "u32"
          },
          {
            "name": "lenSecs",
            "type": "u32"
          },
          {
            "name": "status",
            "type": "u8"
          },
          {
            "name": "entryPrice",
            "docs": [
              "Prices are the feed's raw mantissa (only relative moves matter, so a micro-priced coin keeps full precision);",
              "the app scales them for display with the market's exponent."
            ],
            "type": "u64"
          },
          {
            "name": "exitPrice",
            "type": "u64"
          },
          {
            "name": "strikeLo",
            "type": "u64"
          },
          {
            "name": "strikeHi",
            "type": "u64"
          },
          {
            "name": "openedAt",
            "type": "i64"
          },
          {
            "name": "startTs",
            "type": "i64"
          },
          {
            "name": "endTs",
            "type": "i64"
          },
          {
            "name": "pnlBps",
            "type": "i64"
          },
          {
            "name": "payout",
            "docs": [
              "What the player is paid at settlement (after the fee)."
            ],
            "type": "u64"
          },
          {
            "name": "fee",
            "type": "u64"
          },
          {
            "name": "ko",
            "type": "bool"
          },
          {
            "name": "voided",
            "type": "bool"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "vaultBump",
            "type": "u8"
          },
          {
            "name": "rentPayer",
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "guard",
      "docs": [
        "The admin guard (seeds [GUARD_SEED]): the timelock queue and the two-step admin handover. A separate account so the",
        "live Config keeps its layout."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "delay",
            "docs": [
              "Seconds a queued change waits (at least MIN_TIMELOCK_SECS; raising the rake waits RAKE_TIMELOCK_SECS)."
            ],
            "type": "i64"
          },
          {
            "name": "pendingAdmin",
            "docs": [
              "Set by the admin, accepted by that key (for example a Squads multisig vault)."
            ],
            "type": "pubkey"
          },
          {
            "name": "changes",
            "type": {
              "array": [
                {
                  "defined": {
                    "name": "change"
                  }
                },
                8
              ]
            }
          },
          {
            "name": "seq",
            "type": "u64"
          },
          {
            "name": "squadRulesSet",
            "docs": [
              "Audit N-1 (round 2): squad rules. Until `squad_rules_set` the defaults apply (DEFAULT_CAPTAIN_TENURE_SECS,",
              "DEFAULT_WAR_NOTICE_SECS); the admin may set them once, then raise them at once or lower them through the timelock."
            ],
            "type": "bool"
          },
          {
            "name": "captainTenureSecs",
            "type": "i64"
          },
          {
            "name": "warNoticeSecs",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "handle",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "holding",
      "docs": [
        "Shares of one tokenized stock bought through the Stash, with what they cost. The shares",
        "themselves sit in the player's own token account; this records the cost basis on chain so",
        "a position's profit can be shown without trusting the app."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "mint",
            "type": "pubkey"
          },
          {
            "name": "shares",
            "docs": [
              "Raw token units bought and not yet sold through the Stash."
            ],
            "type": "u64"
          },
          {
            "name": "cost",
            "docs": [
              "USDC base units paid for those shares (reduced pro rata on sells)."
            ],
            "type": "u64"
          },
          {
            "name": "bought",
            "type": "u64"
          },
          {
            "name": "soldUsdc",
            "type": "u64"
          },
          {
            "name": "realized",
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "keeper",
      "docs": [
        "The keeper PDA (seeds [KEEPER_SEED]). Delegated to the rollup once by the admin, with SOL for Magic Action fees."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "ticks",
            "docs": [
              "Ticks run by MagicBlock cranks (duel checks and Royale rounds), for the explorer and the README."
            ],
            "type": "u64"
          },
          {
            "name": "finished",
            "docs": [
              "Games the keeper finished and sent home with a settlement Magic Action."
            ],
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "member",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "clan",
            "type": "pubkey"
          },
          {
            "name": "wallet",
            "type": "pubkey"
          },
          {
            "name": "deposit",
            "docs": [
              "USDC base units this member put in, net of withdrawals (cost basis, for display)."
            ],
            "type": "u64"
          },
          {
            "name": "shares",
            "docs": [
              "Chest shares: withdrawals pay `shares * chest / clan.shares`, and votes weigh by shares."
            ],
            "type": "u64"
          },
          {
            "name": "joinedAt",
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "rentPayer",
            "docs": [
              "Paid the member account's rent; gets it back when the member leaves."
            ],
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "pick",
      "docs": [
        "One player's pick for a private duel. It lives in MagicBlock's Private Ephemeral Rollup (TEE): while the duel is",
        "being set up only that player can read it; start_private_duel copies both picks into the duel and makes them public."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "duel",
            "type": "pubkey"
          },
          {
            "name": "player",
            "type": "pubkey"
          },
          {
            "name": "side",
            "type": "u8"
          },
          {
            "name": "lev",
            "type": "u16"
          },
          {
            "name": "locked",
            "type": "bool"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "player",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "rating",
            "type": "i32"
          },
          {
            "name": "rp",
            "type": "u32"
          },
          {
            "name": "wins",
            "type": "u32"
          },
          {
            "name": "losses",
            "type": "u32"
          },
          {
            "name": "streak",
            "type": "u16"
          },
          {
            "name": "bestStreak",
            "type": "u16"
          },
          {
            "name": "clan",
            "type": "pubkey"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "post",
      "serialization": "bytemuck",
      "repr": {
        "kind": "c"
      },
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "seq",
            "type": "u64"
          },
          {
            "name": "ts",
            "type": "i64"
          },
          {
            "name": "replyTo",
            "docs": [
              "Seq of the post this replies to (u64::MAX when it is not a reply)."
            ],
            "type": "u64"
          },
          {
            "name": "author",
            "type": "pubkey"
          },
          {
            "name": "refkey",
            "type": "pubkey"
          },
          {
            "name": "likes",
            "type": "u32"
          },
          {
            "name": "replies",
            "type": "u16"
          },
          {
            "name": "kind",
            "type": "u8"
          },
          {
            "name": "len",
            "type": "u8"
          },
          {
            "name": "text",
            "type": {
              "array": [
                "u8",
                140
              ]
            }
          },
          {
            "name": "liked",
            "docs": [
              "One bit per profile number: who liked it."
            ],
            "type": {
              "array": [
                "u8",
                128
              ]
            }
          },
          {
            "name": "pad",
            "type": {
              "array": [
                "u8",
                4
              ]
            }
          }
        ]
      }
    },
    {
      "name": "priceFeed",
      "docs": [
        "Clashy-owned price feed. Delegated to the ER and updated about every second by the crank;",
        "the crank commits it back to Solana periodically so base-layer reads stay fresh."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "coin",
            "type": "u8"
          },
          {
            "name": "price",
            "type": "u64"
          },
          {
            "name": "updatedAt",
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "profile",
      "docs": [
        "A player's public face and the controls they set on themselves. Every stake checks it on chain:",
        "the break, the daily limit, and the day streak."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "name",
            "type": {
              "array": [
                "u8",
                16
              ]
            }
          },
          {
            "name": "avatar",
            "type": "u8"
          },
          {
            "name": "dailyLimit",
            "docs": [
              "Most USDC (base units) this player can stake in one UTC day. Lowering applies at once."
            ],
            "type": "u64"
          },
          {
            "name": "pendingLimit",
            "docs": [
              "A raise waits LIMIT_RAISE_DELAY before it applies (0 when none is pending)."
            ],
            "type": "u64"
          },
          {
            "name": "pendingAt",
            "type": "i64"
          },
          {
            "name": "day",
            "docs": [
              "UTC day index of `staked_today`."
            ],
            "type": "i64"
          },
          {
            "name": "stakedToday",
            "type": "u64"
          },
          {
            "name": "breakUntil",
            "docs": [
              "No staking until this time (a break the player took)."
            ],
            "type": "i64"
          },
          {
            "name": "lastActiveDay",
            "docs": [
              "Days in a row with at least one stake or save, and the best run."
            ],
            "type": "i64"
          },
          {
            "name": "dayStreak",
            "type": "u16"
          },
          {
            "name": "bestDayStreak",
            "type": "u16"
          },
          {
            "name": "saveBps",
            "docs": [
              "Share of each win the app moves to the Stash, in basis points (the player's own setting)."
            ],
            "type": "u16"
          },
          {
            "name": "roundupStep",
            "docs": [
              "Round each payment up to this step and save the difference (USDC base units; 0 = off)."
            ],
            "type": "u64"
          },
          {
            "name": "createdAt",
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "number",
            "docs": [
              "Order in which profiles were made (from the registry)."
            ],
            "type": "u32"
          }
        ]
      }
    },
    {
      "name": "proposal",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "clan",
            "type": "pubkey"
          },
          {
            "name": "id",
            "type": "u64"
          },
          {
            "name": "proposer",
            "type": "pubkey"
          },
          {
            "name": "coin",
            "type": "u8"
          },
          {
            "name": "side",
            "type": "u8"
          },
          {
            "name": "lev",
            "type": "u16"
          },
          {
            "name": "sizeBps",
            "type": "u16"
          },
          {
            "name": "yes",
            "type": "u64"
          },
          {
            "name": "no",
            "type": "u64"
          },
          {
            "name": "deadline",
            "type": "i64"
          },
          {
            "name": "status",
            "type": "u8"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "rentPayer",
            "docs": [
              "Round 5 (R3-9): paid the proposal's rent; gets it back when it is closed (close_proposal). Records made before",
              "round 5 are 32 bytes shorter until migrate_record adds this field."
            ],
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "registry",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "profiles",
            "type": "u32"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "roundResolved",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "tournament",
            "type": "pubkey"
          },
          {
            "name": "round",
            "type": "u16"
          },
          {
            "name": "startPrice",
            "type": "u64"
          },
          {
            "name": "endPrice",
            "type": "u64"
          },
          {
            "name": "alive",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "roundVoided",
      "docs": [
        "Round 3 (R3-2): no price was published right after a Royale round's bell; the round was void and nobody lost a life."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "tournament",
            "type": "pubkey"
          },
          {
            "name": "round",
            "type": "u16"
          }
        ]
      }
    },
    {
      "name": "sessionTokenV2",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "authority",
            "type": "pubkey"
          },
          {
            "name": "targetProgram",
            "type": "pubkey"
          },
          {
            "name": "sessionSigner",
            "type": "pubkey"
          },
          {
            "name": "feePayer",
            "type": "pubkey"
          },
          {
            "name": "validUntil",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "squadTerm",
      "docs": [
        "A squad's captaincy record (seeds [SQUAD_SEED, clan], audit N-1 round 2): written whenever the captaincy changes hands",
        "by claim or transfer. A squad without one is still led by its founder, whose tenure runs from the founding."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "clan",
            "type": "pubkey"
          },
          {
            "name": "captain",
            "type": "pubkey"
          },
          {
            "name": "since",
            "docs": [
              "When `captain` took the role."
            ],
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "rentPayer",
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "stash",
      "docs": [
        "The savings jar: USDC in a vault only its owner can take out, with a goal and a record of where",
        "the money came from (put in, round-ups on payments, slices of wins)."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "goal",
            "type": "u64"
          },
          {
            "name": "goalName",
            "type": {
              "array": [
                "u8",
                24
              ]
            }
          },
          {
            "name": "savedManual",
            "type": "u64"
          },
          {
            "name": "savedRoundup",
            "type": "u64"
          },
          {
            "name": "savedWins",
            "type": "u64"
          },
          {
            "name": "withdrawn",
            "type": "u64"
          },
          {
            "name": "saves",
            "type": "u32"
          },
          {
            "name": "openedAt",
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "vaultBump",
            "type": "u8"
          },
          {
            "name": "rentPayer",
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "tournament",
      "docs": [
        "An on-chain Royale: escrowed entries, up/down calls each round on the ER, last one standing."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "creator",
            "type": "pubkey"
          },
          {
            "name": "nonce",
            "type": "u64"
          },
          {
            "name": "entry",
            "type": "u64"
          },
          {
            "name": "coin",
            "type": "u8"
          },
          {
            "name": "vrfPending",
            "type": "bool"
          },
          {
            "name": "maxPlayers",
            "type": "u8"
          },
          {
            "name": "count",
            "type": "u8"
          },
          {
            "name": "players",
            "type": {
              "array": [
                "pubkey",
                16
              ]
            }
          },
          {
            "name": "lives",
            "type": {
              "array": [
                "u8",
                16
              ]
            }
          },
          {
            "name": "calls",
            "docs": [
              "0 no call, 1 up, 2 down, for the current round."
            ],
            "type": {
              "array": [
                "u8",
                16
              ]
            }
          },
          {
            "name": "startLives",
            "type": "u8"
          },
          {
            "name": "alive",
            "type": "u8"
          },
          {
            "name": "round",
            "type": "u16"
          },
          {
            "name": "maxRounds",
            "type": "u16"
          },
          {
            "name": "roundSecs",
            "type": "u32"
          },
          {
            "name": "roundPrice",
            "type": "u64"
          },
          {
            "name": "roundStartedAt",
            "type": "i64"
          },
          {
            "name": "status",
            "type": "u8"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "vaultBump",
            "type": "u8"
          },
          {
            "name": "createdAt",
            "docs": [
              "Lobby opened; after TOUR_LOBBY_SECS anyone can cancel an unstarted tournament (full refunds)."
            ],
            "type": "i64"
          },
          {
            "name": "rentPayer",
            "docs": [
              "Paid the tournament vault's rent; gets it back when the vault closes."
            ],
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "tradeFee",
      "docs": [
        "A protocol fee taken on a trade (kind 1 = Stash stock buy, 2 = Stash stock sell), paid to the treasury."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "kind",
            "type": "u8"
          },
          {
            "name": "mint",
            "type": "pubkey"
          },
          {
            "name": "notional",
            "type": "u64"
          },
          {
            "name": "fee",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "tradeFinished",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "trade",
            "type": "pubkey"
          },
          {
            "name": "player",
            "type": "pubkey"
          },
          {
            "name": "game",
            "type": "u16"
          },
          {
            "name": "kind",
            "type": "u8"
          },
          {
            "name": "market",
            "type": "u8"
          },
          {
            "name": "side",
            "type": "u8"
          },
          {
            "name": "entryPrice",
            "type": "u64"
          },
          {
            "name": "exitPrice",
            "type": "u64"
          },
          {
            "name": "pnlBps",
            "type": "i64"
          },
          {
            "name": "payout",
            "type": "u64"
          },
          {
            "name": "ko",
            "type": "bool"
          },
          {
            "name": "voided",
            "type": "bool"
          }
        ]
      }
    },
    {
      "name": "tradeSettled",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "trade",
            "type": "pubkey"
          },
          {
            "name": "player",
            "type": "pubkey"
          },
          {
            "name": "payout",
            "type": "u64"
          },
          {
            "name": "fee",
            "type": "u64"
          },
          {
            "name": "toHouse",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "vote",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "proposal",
            "type": "pubkey"
          },
          {
            "name": "voter",
            "type": "pubkey"
          },
          {
            "name": "yes",
            "type": "bool"
          },
          {
            "name": "weight",
            "type": "u64"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "rentPayer",
            "docs": [
              "Round 5 (R3-9): paid the vote's rent; gets it back when it is closed (close_vote)."
            ],
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "voteLock",
      "docs": [
        "A member's vote lock in one squad (seeds [VOTE_LOCK_SEED, clan, wallet]). Until `locked_until` that member's own",
        "shares can't be withdrawn (so one deposit can't vote twice); nobody else's are affected (audit H-1)."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "clan",
            "type": "pubkey"
          },
          {
            "name": "wallet",
            "type": "pubkey"
          },
          {
            "name": "lockedUntil",
            "docs": [
              "The latest voting deadline among this member's votes. Votes can't be cast after a deadline, so once it has passed",
              "the member's shares can't be counted twice and are free to withdraw."
            ],
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "rentPayer",
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "war",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "clanA",
            "type": "pubkey"
          },
          {
            "name": "clanB",
            "type": "pubkey"
          },
          {
            "name": "nonce",
            "type": "u64"
          },
          {
            "name": "stake",
            "type": "u64"
          },
          {
            "name": "duration",
            "type": "i64"
          },
          {
            "name": "startTs",
            "type": "i64"
          },
          {
            "name": "endTs",
            "type": "i64"
          },
          {
            "name": "baseA",
            "type": "i64"
          },
          {
            "name": "baseB",
            "type": "i64"
          },
          {
            "name": "chestA",
            "type": "u64"
          },
          {
            "name": "chestB",
            "type": "u64"
          },
          {
            "name": "returnBps",
            "docs": [
              "Return in basis points of the starting chest, recorded at settlement."
            ],
            "type": {
              "array": [
                "i64",
                2
              ]
            }
          },
          {
            "name": "status",
            "type": "u8"
          },
          {
            "name": "winner",
            "docs": [
              "0 none, 1 clan A, 2 clan B, 3 tie."
            ],
            "type": "u8"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "vaultBump",
            "type": "u8"
          },
          {
            "name": "rentPayer",
            "docs": [
              "Paid the war vault's rent; gets it back when the vault closes."
            ],
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "warClaimed",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "war",
            "type": "pubkey"
          },
          {
            "name": "wallet",
            "type": "pubkey"
          },
          {
            "name": "side",
            "type": "u8"
          },
          {
            "name": "amount",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "warEnlisted",
      "docs": [
        "Round 3 (R3-1): a member enlisted part of their chest shares in a war."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "war",
            "type": "pubkey"
          },
          {
            "name": "wallet",
            "type": "pubkey"
          },
          {
            "name": "side",
            "type": "u8"
          },
          {
            "name": "amount",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "warMarked",
      "docs": [
        "Round 5 (R5-1/R5-3): the crank priced a war position: its entry (`bell` false) or its mark at the bell (`bell` true)."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "war",
            "type": "pubkey"
          },
          {
            "name": "position",
            "type": "pubkey"
          },
          {
            "name": "bell",
            "type": "bool"
          },
          {
            "name": "price",
            "type": "u64"
          },
          {
            "name": "published",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "warPool",
      "docs": [
        "A war's money (seeds [WAR_POOL_SEED, war], audit R3-1): only what members of each squad chose to enlist is at stake,",
        "never the rest of either chest. Self-contained so tickets can be claimed after the War record is closed."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "war",
            "type": "pubkey"
          },
          {
            "name": "state",
            "type": "u8"
          },
          {
            "name": "enlisted",
            "docs": [
              "USDC enlisted per side (0 = squad A, 1 = squad B). Fixed once the war is live."
            ],
            "type": {
              "array": [
                "u64",
                2
              ]
            }
          },
          {
            "name": "tickets",
            "docs": [
              "Tickets not yet claimed, per side."
            ],
            "type": {
              "array": [
                "u32",
                2
              ]
            }
          },
          {
            "name": "payout",
            "docs": [
              "After settlement: what each side's tickets share (the winner's pot minus rake, plus any amount over the stake)."
            ],
            "type": {
              "array": [
                "u64",
                2
              ]
            }
          },
          {
            "name": "paid",
            "docs": [
              "Paid out so far per side (the last ticket of a side takes the rest, so rounding never strands money)."
            ],
            "type": {
              "array": [
                "u64",
                2
              ]
            }
          },
          {
            "name": "stake",
            "docs": [
              "The stake each side actually put at risk: min of the two sides' enlisted amounts (set at acceptance)."
            ],
            "type": "u64"
          },
          {
            "name": "vaultBump",
            "type": "u8"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "rentPayer",
            "docs": [
              "Paid the pool's and the vault's rent; gets both back when the last ticket is claimed."
            ],
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "warSettled",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "war",
            "type": "pubkey"
          },
          {
            "name": "winner",
            "type": "u8"
          },
          {
            "name": "returnBps",
            "type": {
              "array": [
                "i64",
                2
              ]
            }
          },
          {
            "name": "payout",
            "docs": [
              "What each side's tickets share."
            ],
            "type": {
              "array": [
                "u64",
                2
              ]
            }
          }
        ]
      }
    },
    {
      "name": "warTicket",
      "docs": [
        "One member's enlistment in a war (seeds [WAR_TICKET_SEED, war, wallet]): USDC they moved out of their squad's chest",
        "into the war vault by burning their own chest shares."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "war",
            "type": "pubkey"
          },
          {
            "name": "wallet",
            "type": "pubkey"
          },
          {
            "name": "side",
            "docs": [
              "0 = squad A, 1 = squad B."
            ],
            "type": "u8"
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "rentPayer",
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "warTradeOpened",
      "docs": [
        "Round 5 (R5-1): a war trade was executed; the crank prices its entry from a base price published after `opened_at`."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "war",
            "type": "pubkey"
          },
          {
            "name": "clan",
            "type": "pubkey"
          },
          {
            "name": "position",
            "type": "pubkey"
          },
          {
            "name": "openedAt",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "warVoided",
      "docs": [
        "Round 3 (R3-4): a live war was voided because an open position's price went stale; every ticket is refunded."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "war",
            "type": "pubkey"
          },
          {
            "name": "coin",
            "type": "u8"
          },
          {
            "name": "feedUpdatedAt",
            "type": "i64"
          }
        ]
      }
    }
  ]
};
