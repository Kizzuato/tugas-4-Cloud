const express = require("express")
const multer = require("multer")
const cors = require("cors")

const s3 = require("./s3")
const db = require("./db")

const app = express()
const upload = multer()

app.use(cors())
app.use(express.json())
app.use(express.static("public"))

app.post("/upload", upload.single("file"), async (req, res) => {

  const file = req.file

  const params = {
    Bucket: process.env.S3_BUCKET,
    Key: file.originalname,
    Body: file.buffer
  }

  try {

    const data = await s3.upload(params).promise()

    const sql = `
      INSERT INTO files (file_name, file_url, file_size)
      VALUES (?, ?, ?)
    `

    db.query(sql, [
      file.originalname,
      data.Location,
      file.size
    ])

    res.json({
      message: "Upload berhasil",
      url: data.Location
    })

  } catch (err) {
    res.status(500).json(err)
  }

})

app.get("/files", (req, res) => {

  db.query("SELECT * FROM files", (err, result) => {

    if (err) return res.status(500).json(err)

    res.json(result)

  })

})

app.delete("/files/:id", (req, res) => {

  const id = req.params.id

  db.query("SELECT * FROM files WHERE id=?", [id], async (err, rows) => {

    const file = rows[0]

    await s3.deleteObject({
      Bucket: process.env.S3_BUCKET,
      Key: file.file_name
    }).promise()

    db.query("DELETE FROM files WHERE id=?", [id])

    res.json({message: "deleted"})

  })

})

app.listen(3000, () => {
  console.log("server running on port 3000")
})