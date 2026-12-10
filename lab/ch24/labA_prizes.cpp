/* Chapter 24, Lab 24A: the arcade's prize counter. A shelf of prizes, each priced by its own
 * class. Find what 1000 tickets buy with Ghidra, not here. */
#include <cstdio>
#include <string>
#include <vector>

class Prize {
public:
    Prize(const char *label, int stock) : label_(label), stock_(stock) {}
    virtual ~Prize() {}
    virtual int cost(int qty) const = 0;
    int stock() const { return stock_; }
    const std::string &label() const { return label_; }

protected:
    std::string label_;
    int stock_;
};

class Gadget : public Prize {
public:
    Gadget() : Prize("gadget", 3) {}
    int cost(int qty) const override { return 350 * qty + 60; }
};

class Plush : public Prize {
public:
    Plush() : Prize("plush", 6) {}
    int cost(int qty) const override { return 125 * qty; }
};

class CandyJar : public Prize {
public:
    CandyJar() : Prize("candy jar", 30) {}
    int cost(int qty) const override { return 40 * qty - (qty / 5) * 25; }
};

class Kite : public Prize {
public:
    Kite() : Prize("kite", 12) {}
    int cost(int qty) const override { return 90 * qty + 100; }
};

int main(void) {
    std::vector<Prize *> shelf;
    shelf.push_back(new Gadget());
    shelf.push_back(new Plush());
    shelf.push_back(new CandyJar());
    shelf.push_back(new Kite());

    int pos, qty, result = 1;
    printf("You have 1000 tickets.\nShelf position: ");
    if (scanf("%d", &pos) != 1 || pos < 0 || pos >= (int)shelf.size()) {
        puts("No such shelf.");
        result = 2;
    } else {
        printf("How many: ");
        if (scanf("%d", &qty) != 1 || qty < 1) {
            puts("Pick at least one.");
            result = 2;
        } else if (qty > shelf[pos]->stock()) {
            puts("Out of stock.");
        } else if (shelf[pos]->cost(qty) != 1000) {
            puts("That isn't 1000 tickets.");
        } else {
            printf("Prize claimed: %d x %s.\n", qty, shelf[pos]->label().c_str());
            result = 0;
        }
    }
    for (Prize *p : shelf) delete p;
    return result;
}
