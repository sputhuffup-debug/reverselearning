# How to study with this course

About 10 minutes to read. This page explains how the course is built to help you remember what you learn, and gives you a routine to follow. None of it is about reverse engineering itself, but it decides how much of the reverse engineering stays with you.

## What the research says

Learning researchers have tested study methods for decades, in labs and in real classes. A few results are strong and hold across ages, subjects and abilities:

- **Testing yourself beats rereading.** Trying to recall something, and then seeing the answer, makes it stick far better than reading it again. A large review of ten common study methods rated practice testing as one of only two with high usefulness; rereading, highlighting and summarizing were rated low (Dunlosky and others, 2013). A meta-analysis of over 200 studies found practice tests beat restudying, and that multiple-choice questions work well for this (Adesope and others, 2017).
- **Spacing beats cramming.** The same study time spread over several days gives much better long-term memory than one long session. Recalling something just as you are about to forget it is the best moment to practise it. Spacing was the other method rated highly useful (Dunlosky and others, 2013); one meta-analysis found spaced retrieval improved final test scores by about three quarters of a standard deviation (Latimier and others, 2021). The exact gaps matter less than having gaps at all: that review found no clear difference between growing and even gaps.
- **Mixing topics helps you tell them apart.** Practising different kinds of problem in a mixed order, instead of a block of one kind at a time, has a medium-sized benefit, largest when the topics look alike (Brunmair and Richter, 2019). In this course, many instruction patterns look alike: `jl` against `jb`, a struct field against an array index, `.data` against `.rdata`.
- **Beginners learn best from worked examples, then less and less help.** Studying a solved example teaches a beginner more than solving from scratch. As you gain skill, the same help starts to get in the way, so it should fade (the "expertise reversal effect"; Tetzlaff and others, 2025).
- **Predicting first makes you think.** Committing to an answer before you see the result, even a wrong one, makes you notice exactly where your understanding was off.

**Why it feels harder.** These methods feel slower than rereading. Rereading feels productive because the text looks familiar, but recognizing a page is not the same as being able to use it. The struggle of recalling, or of getting a quick check wrong, is part of what makes the learning last. Researchers call these "desirable difficulties" (Bjork and Bjork, 2011).

## How the course uses it

| Method | Where you meet it |
| --- | --- |
| Testing yourself | The **quick checks** in every chapter, **Check yourself** at the end of each chapter, and the **checkpoints**: a program you solve without its source. |
| Spacing | The **warm-up** at the start of each chapter asks about earlier chapters. The Note Atlas's **Review** page brings back every quick check you have answered, after 1, 3, 7, 16 and 35 days while you keep getting it right. |
| Mixing topics | A Review session mixes questions from different chapters. The capstone chapters ([9](chapters/09-capstone-solve-and-patch-ex3.md) and [14](chapters/14-capstone-the-boarding-pass.md)) and the checkpoints combine techniques from several chapters. |
| Worked examples, then less help | Each new idea goes Understand, Observe, Practice, Apply. In the labs, **Lab A** is guided, with hints folded away, and **Lab B** you do on your own. |
| Predicting first | Every **Practice** step asks for a prediction before you run or check anything. |

## A routine for each session

1. **Start with Review** (5 to 10 minutes). Open the Note Atlas (`Atlas.cmd`) and go to **Review**. Answer what is due before you read anything new. If the Atlas isn't open, skip to step 2.
2. **Do the warm-up from memory.** Don't look back first. A miss tells you what to reread before you go on.
3. **Read one section, then answer its quick check before you reread anything.** If you get it wrong, read the explanation, then reread the part of the section it points to.
4. **Predict, then check.** Write your prediction in your notes before you run the program, open the debugger or unfold an answer. Compare afterwards, and write down what surprised you.
5. **Try before you open a hint.** In Lab A, give each step a real try, about 10 minutes of being stuck, before you open a hint. Open one hint at a time.
6. **Do Lab B on another day if you can.** Coming back after a night's sleep is a small spaced practice in itself, and it shows what you really kept.
7. **End with Check yourself, from memory.** Answer it before you read the Key takeaways. The takeaways are for checking yourself and for review later, not for a first read.

**Spread it out.** Three sessions of an hour in a week teach more than one session of three hours. If a chapter is long, stop at the end of a section and pick up there next time, starting again with Review.

## Sources

- Dunlosky, J., Rawson, K. A., Marsh, E. J., Nathan, M. J., and Willingham, D. T. (2013). Improving students' learning with effective learning techniques. *Psychological Science in the Public Interest*, 14(1), 4–58. A shorter version for teachers: [Strengthening the student toolbox](https://www.aft.org/ae/fall2013/dunlosky).
- Adesope, O. O., Trevisan, D. A., and Sundararajan, N. (2017). [Rethinking the use of tests: a meta-analysis of practice testing](https://education.wsu.edu/documents/2018/01/rethinking-use-tests.pdf/). *Review of Educational Research*, 87(3), 659–701.
- Latimier, A., Peyre, H., and Ramus, F. (2021). [A meta-analytic review of the benefit of spacing out retrieval practice episodes on retention](https://link.springer.com/10.1007/s10648-020-09572-8). *Educational Psychology Review*, 33, 959–987.
- Brunmair, M., and Richter, T. (2019). [Similarity matters: a meta-analysis of interleaved learning and its moderators](https://pubmed.ncbi.nlm.nih.gov/31556629/). *Psychological Bulletin*, 145(11), 1029–1052.
- Tetzlaff, L., Simonsmeier, B., Peters, T., and Brod, G. (2025). A cornerstone of adaptivity: a meta-analysis of the expertise reversal effect. *Learning and Instruction*, 98, 102142.
- Bjork, E. L., and Bjork, R. A. (2011). Making things hard on yourself, but in a good way: creating desirable difficulties to enhance learning. In *Psychology and the Real World*, 56–64.
