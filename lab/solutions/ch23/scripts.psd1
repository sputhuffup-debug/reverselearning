# SPOILERS: Chapter 23 solution scripts, run by tests/Test-Kit.ps1 (with -Headless) through
# analyzeHeadless -postScript <Script> <ScriptArgs> against the built Program. Each passes when the
# output contains every Expect string. The scripts print with println(), so their lines appear in
# the output as "<Script>> ...".
# The skeletons in lab/ch23/scripts use the same class names, so never put both folders on
# Ghidra's script path at once.
@{
    Scripts = @(
        @{ Name = 'list functions';          Script = 'Ch23ListFunctions.java';  Program = 'ch07/ex1'; Expect = @('strcmp', ' thunk', 'Functions: ') }
        @{ Name = 'find strcmp calls';       Script = 'Ch23FindCalls.java';      Program = 'ch07/ex1'; Expect = @('string argument: "hunter2-ghidra"', 'Calls to strcmp: 1') }
        @{ Name = 'find puts calls';         Script = 'Ch23FindCalls.java';      Program = 'ch09/ex3'; Expect = @('string argument: "Debugger detected. Bye."', 'Calls to puts: 3')
           ScriptArgs = @('puts') }
        @{ Name = 'decode ex3 key';          Script = 'Ch23DecodeKey.java';      Program = 'ch09/ex3'; Expect = @('Key: R3v3rs1ng_D4y1') }
        @{ Name = 'decode ch23 ex1 messages'; Script = 'Ch23DecodeMessages.java'; Program = 'ch23/ex1'; Expect = @('Unlock word: brass-lantern-7', "Keeper's log, week one.", '15 key 0xc1 sealed') }
        @{ Name = 'decode ch23 checkpoint';   Script = 'Ch23Checkpoint.java';     Program = 'ch23/checkpoint'; Expect = @('Passphrase: north-relay-holds-at-dawn-42', 'Live stations: 28') }
        @{ Name = 'lab 23A ferry manifest';    Script = 'Ch23LabFerry.java';    Program = 'ch23/ferry';    Expect = @('key 0x5c', '11 MZ4-61 deck 1 flags 0x06 HELD', 'Held booking: MZ4-61') }
        @{ Name = 'lab 23B save slot board';   Script = 'Ch23LabSaveGame.java'; Program = 'ch23/savegame'; Expect = @('magic HSG1, 18 pieces', 'Pieces: 18, captured: 3', 'Blue flag: f7') }
    )
}
