const mongoose = require("mongoose");

// DB Connection
mongoose.connect("mongodb://127.0.0.1:27017/bankDB", {
  useNewUrlParser: true,
  useUnifiedTopology: true
})
.then(() => console.log("✅ DB Connected"))
.catch(err => console.log("❌ DB Error:", err));

// Schemas
const accountSchema = new mongoose.Schema({
  name: String,
  balance: Number
});
const Account = mongoose.model("Account", accountSchema);

const transactionSchema = new mongoose.Schema({
  from: String,
  to: String,
  amount: Number,
  status: String,
  date: { type: Date, default: Date.now }
});
const Transaction = mongoose.model("Transaction", transactionSchema);

// Create Accounts
async function createAccounts() {
  await Account.deleteMany();

  const accounts = await Account.create([
    { name: "Alice", balance: 5000 },
    { name: "Bob", balance: 3000 }
  ]);

  console.log("✅ Accounts Created");
  return accounts;
}

// Transaction Function
async function transferMoney(fromId, toId, amount) {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const sender = await Account.findById(fromId).session(session);
    const receiver = await Account.findById(toId).session(session);

    if (!sender || !receiver) {
      throw new Error("Account not found");
    }

    if (sender.balance < amount) {
      throw new Error("Insufficient balance");
    }

    // Debit
    sender.balance -= amount;
    await sender.save({ session });

    // Credit
    receiver.balance += amount;
    await receiver.save({ session });

    // Log success
    await Transaction.create([{
      from: sender.name,
      to: receiver.name,
      amount,
      status: "SUCCESS"
    }], { session });

    await session.commitTransaction();
    session.endSession();

    console.log("✅ Transaction Successful:", amount);

  } catch (err) {
    await session.abortTransaction();
    session.endSession();

    // Log failure
    await Transaction.create({
      from: fromId,
      to: toId,
      amount,
      status: "FAILED"
    });

    console.log("❌ Transaction Failed:", err.message);
  }
}

// Run Program (MAIN)
async function run() {
  try {
    const accounts = await createAccounts();

    await transferMoney(accounts[0]._id, accounts[1]._id, 1000);   // success
    await transferMoney(accounts[0]._id, accounts[1]._id, 10000);  // fail

  } catch (err) {
    console.log("❌ Error:", err.message);
  } finally {
    mongoose.connection.close(); // close DB properly
  }
}

run();