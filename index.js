const { MongoClient } = require('mongodb');
const express = require('express');
const cors = require('cors');

const uri = 'mongodb://localhost:27017';
const client = new MongoClient(uri);
const dbName = 'quizzy-sambo-db';
let db;

async function connectMongo() {
  try {
    await client.connect();
    db = client.db(dbName);
    console.log('Connected to MongoDB');
    // You can now use `db` to access collections
  } catch (err) {
    console.error('MongoDB connection error:', err);
  }
} 
connectMongo();
const expressApp = express();
expressApp.use(cors({ origin: 'http://localhost:5173' }));
expressApp.use(express.json());



class Quiz{
  constructor(code = null) {
    this.roomCode = code;
    this.users = [];
    this.questions = [];
    this.answers = [];
  }

  async RoomCodeExistsInDb() {
    const quizDBRef = db.collection('quizzes');
    const dbResponse = await quizDBRef.findOne({ roomCode: this.roomCode });
    console.log('Room code exists check, database response:', dbResponse);
    return dbResponse !== null;
  }

  SaveQuizToDB() {
    if (!db) {
      console.error('Database not connected');
      return;
    }
    db.collection('quizzes').insertOne({
      roomCode: this.roomCode,
      users: this.users,
      questions: this.questions,
      answers: this.answers
    }, (err, result) => {
      if (err) {
        console.error('Error inserting quiz:', err);
      } else {
        console.log('Quiz inserted with _id:', result.insertedId);
      }
    });
  }

  UpdateDB() {
    const quizRef = db.collection('quizzes');
    quizRef.updateOne(
      { roomCode: this.roomCode },
      {
        $set: {
          users: this.users,
          questions: this.questions,
          answers: this.answers
        }
      }
    );
  }

  ParseDBResponse(dbResponse) {
    this.roomCode = dbResponse.roomCode;
    this.users = dbResponse.users;
    this.questions = dbResponse.questions;
    this.answers = dbResponse.answers;
  }

  async GetQuizState() {
    const quizDBRef = db.collection('quizzes');
    const dbResponse = await quizDBRef.findOne({ roomCode: this.roomCode });
    console.log('Database response:', dbResponse);
    if (dbResponse) {
      this.ParseDBResponse(dbResponse);
    }
  }

  GenerateRoomCode() {
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += letters.charAt(Math.floor(Math.random() * letters.length));
    }
    console.log('Generated room code:', code);
    return code;
  }

  AddHost(name) {
    this.users.push({ name: name, score: 0, host: true });
    this.UpdateDB();
  }
  AddUser(name) {
    this.users.push({ name: name, score: 0 });
    this.UpdateDB();
  }

  AddQuestion(question, correctAnswer, wrongAnswers = []) {
    this.questions.push({ question, correctAnswer, wrongAnswers });
    this.UpdateDB();

  } 
  AddAnswer(userName, questionIndex, answer) {
    this.answers.push({ userName, questionIndex, answer });
    this.UpdateDB();
  }

  async CreateRoom() {
    this.roomCode = this.GenerateRoomCode();
    //check if room code exists in db
    while (await this.RoomCodeExistsInDb()) {
      this.roomCode = this.GenerateRoomCode();
    }
    
    this.SaveQuizToDB();
  }
}

expressApp.post('/create-room', async (req, res) => {
  try{
    const quiz = new Quiz();
    await quiz.CreateRoom();
    quiz.AddHost(req.body.name);
    res.json(quiz);
    console.log(`POST /create-room Called and quiz returned: `, quiz);
  } catch (error) {
    console.error("Error creating quiz:", error);
    res.status(500).json({ error: "Failed to create quiz" });
  }
});
expressApp.put('/room/:code/join', async (req, res) => {
  try{
    const quiz = new Quiz(req.params.code);
    await quiz.GetQuizState();
    quiz.AddUser(req.body.name);
    res.json(quiz);
    console.log(`PUT /room/${req.params.code}/join Called and quiz returned: `, quiz);

  } catch (error) {
    console.error("Error adding user:", error);
    res.status(500).json({ error: "Failed to add user" });
  }
});

expressApp.get('/room/:code', async (req, res) => {
  try{
    var quiz = new Quiz(req.params.code);
    await quiz.GetQuizState();
    res.json(quiz);
    console.log(`GET /room/${req.params.code} Called and quiz returned: `, quiz);
  } catch (error) {
    console.error("Error getting quiz:", error);
    res.status(500).json({ error: "Failed to get quiz" });
  }
});

expressApp.listen(3001, () => {
  console.log('Server running on http://localhost:3001');
});